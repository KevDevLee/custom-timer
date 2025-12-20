import { Routes, Route, Link } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import {
  DEFAULT_CUSTOM_CONFIG,
  loadCustomConfig,
  saveCustomConfig
} from './storage'

const PRESET_PROGRAMS = [
  {
    id: 'classic-3030',
    name: '30s halten / 30s Pause',
    description: 'Sanfter Einstieg für kontrollierte statische Übungen.',
    workDuration: 30,
    restDuration: 30,
    sets: 5,
    notes: 'Achte auf ruhige Atmung und gleichmäßige Spannung.'
  },
  {
    id: 'endurance-4515',
    name: '45s halten / 15s Pause',
    description: 'Intensiver Fokus auf Ausdauer bei kurzer Erholung.',
    workDuration: 45,
    restDuration: 15,
    sets: 6,
    notes: 'Halte die Position stabil, Pausen zum Ausschütteln nutzen.'
  },
  {
    id: 'emil-nohangs',
    name: "Emil's Nohangs 10/20",
    description: '20 Wiederholungen mit 10s Hang / 20s Pause für Fingerboard-Submax.',
    workDuration: 10,
    restDuration: 20,
    sets: 20,
    notes: 'Zwischen Griffwechseln 2 Min Pause einplanen.',
    repStages: [
      { label: 'Isometric Hang', count: 6 },
      { label: 'Front 3 Open', count: 6 },
      { label: 'Front 2 Open', count: 2 },
      { label: 'Middle 2 Open', count: 2 },
      { label: 'Front 2 Half Crimp', count: 2 },
      { label: 'Middle 2 Half Crimp', count: 2 }
    ]
  }
]

const formatTime = (totalSeconds) => {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

const ModeCard = ({ mode, isActive, onSelect }) => {
  const restLabel =
    mode.restDuration > 0 ? `${mode.restDuration}s Pause` : 'keine Pause'

  return (
    <button
      className={`mode-card ${isActive ? 'mode-card--active' : ''}`}
      onClick={() => onSelect(mode.id)}
      type="button"
    >
      <header className="mode-card__header">
        <div>
          <p className="mode-card__eyebrow">Übungsprogramm</p>
          <h3>{mode.name}</h3>
        </div>
        {isActive && <span className="mode-card__pill">aktiv</span>}
      </header>
      <p className="mode-card__description">{mode.description}</p>
      <div className="mode-card__meta">
        <span>{mode.workDuration}s halten</span>
        <span>{restLabel}</span>
        <span>{mode.sets} Sätze</span>
      </div>
    </button>
  )
}

const TimerModule = ({ allowCustom, defaultModeId }) => {
  const initialMode = allowCustom
    ? defaultModeId ?? 'custom'
    : PRESET_PROGRAMS[0].id

  const [selectedModeId, setSelectedModeId] = useState(initialMode)
  const [customConfig, setCustomConfig] = useState(() => loadCustomConfig())
  const [saveFeedback, setSaveFeedback] = useState('')
  const saveFeedbackTimeout = useRef(null)

  useEffect(() => {
    saveCustomConfig(customConfig)
  }, [customConfig])

  useEffect(() => {
    return () => {
      if (saveFeedbackTimeout.current) {
        clearTimeout(saveFeedbackTimeout.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!allowCustom && selectedModeId === 'custom') {
      setSelectedModeId(PRESET_PROGRAMS[0].id)
    }
  }, [allowCustom, selectedModeId])

  const activeProgram = useMemo(() => {
    if (selectedModeId === 'custom') {
      return { ...customConfig, id: 'custom' }
    }

    return (
      PRESET_PROGRAMS.find((program) => program.id === selectedModeId) ??
      PRESET_PROGRAMS[0]
    )
  }, [selectedModeId, customConfig])

  const [phase, setPhase] = useState('idle')
  const [secondsLeft, setSecondsLeft] = useState(activeProgram.workDuration)
  const [currentSet, setCurrentSet] = useState(1)
  const [isRunning, setIsRunning] = useState(false)

  const canStart =
    Number.isFinite(activeProgram.workDuration) &&
    activeProgram.workDuration > 0 &&
    activeProgram.sets > 0

  const resetTimer = useCallback(() => {
    setIsRunning(false)
    setPhase('idle')
    setSecondsLeft(activeProgram.workDuration)
    setCurrentSet(1)
  }, [activeProgram])

  useEffect(() => {
    resetTimer()
  }, [resetTimer])

  const startTimer = useCallback(() => {
    if (!canStart) return
    setPhase('work')
    setSecondsLeft(activeProgram.workDuration)
    setCurrentSet(1)
    setIsRunning(true)
  }, [activeProgram, canStart])

  const advanceSet = useCallback(() => {
    setCurrentSet((previous) => {
      if (previous >= activeProgram.sets) {
        setPhase('finished')
        setIsRunning(false)
        setSecondsLeft(0)
        return previous
      }

      const next = previous + 1
      setPhase('work')
      setSecondsLeft(activeProgram.workDuration)
      return next
    })
  }, [activeProgram])

  useEffect(() => {
    if (!isRunning || phase === 'idle' || phase === 'finished') {
      return
    }

    const intervalId = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1))
    }, 1000)

    return () => clearInterval(intervalId)
  }, [isRunning, phase])

  useEffect(() => {
    if (!isRunning || phase === 'idle' || phase === 'finished') {
      return
    }

    if (secondsLeft > 0) {
      return
    }

    if (phase === 'work') {
      if (activeProgram.restDuration > 0) {
        setPhase('rest')
        setSecondsLeft(activeProgram.restDuration)
      } else {
        advanceSet()
      }
    } else if (phase === 'rest') {
      advanceSet()
    }
  }, [secondsLeft, isRunning, phase, activeProgram, advanceSet])

  const phaseDuration =
    phase === 'rest' ? activeProgram.restDuration : activeProgram.workDuration
  const phaseProgress =
    phase === 'finished'
      ? 1
      : phaseDuration > 0
        ? (phaseDuration - secondsLeft) / phaseDuration
        : 0

  const totalSets = activeProgram.sets
  const effectiveRestSets = Math.max(totalSets - 1, 0)
  const totalSeconds =
    activeProgram.workDuration * totalSets +
    activeProgram.restDuration * effectiveRestSets

  const getStageLabelForRep = useCallback(
    (repNumber) => {
      if (!activeProgram.repStages || repNumber < 1) return null
      let count = 0
      for (const stage of activeProgram.repStages) {
        count += stage.count
        if (repNumber <= count) {
          return stage.label
        }
      }
      return null
    },
    [activeProgram]
  )

  const stageLabels = useMemo(() => {
    if (!activeProgram.repStages) return null
    const currentRep = Math.min(
      phase === 'rest' ? currentSet : currentSet,
      totalSets
    )
    const currentLabel = getStageLabelForRep(currentRep)
    const nextLabel = getStageLabelForRep(currentSet + (phase === 'rest' ? 1 : 0))
    return { currentLabel, nextLabel }
  }, [activeProgram, currentSet, totalSets, phase, getStageLabelForRep])

  const phaseActionText = {
    idle: 'Bereit',
    work: 'Halten',
    rest: 'Pause',
    finished: 'Geschafft'
  }[phase]

  const audioCtxRef = useRef(null)
  const prevSecondsRef = useRef(secondsLeft)
  const [soundEnabled, setSoundEnabled] = useState(true)

  const playTone = useCallback(
    (frequency) => {
      if (!soundEnabled) return
      const AudioContext =
        window.AudioContext || window.webkitAudioContext
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') {
        ctx.resume()
      }
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = frequency
      gain.gain.value = 0.08
      osc.connect(gain).connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.18)
    },
    [soundEnabled]
  )

  useEffect(() => {
    if (!soundEnabled) {
      prevSecondsRef.current = secondsLeft
      return
    }
    const prevSeconds = prevSecondsRef.current
    if (
      phase !== 'idle' &&
      phase !== 'finished' &&
      secondsLeft <= 3 &&
      secondsLeft > 0 &&
      secondsLeft !== prevSeconds
    ) {
      playTone(750)
    } else if (
      phase !== 'idle' &&
      phase !== 'finished' &&
      secondsLeft === 0 &&
      prevSeconds !== 0
    ) {
      playTone(1020)
    }
    prevSecondsRef.current = secondsLeft
  }, [secondsLeft, phase, soundEnabled, playTone])

  const toggleSound = () => {
    if (!audioCtxRef.current) {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      audioCtxRef.current = new AudioContext()
    } else if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume()
    }
    setSoundEnabled((prev) => !prev)
  }

  const primaryActionLabel = (() => {
    if (phase === 'finished') return 'Nochmal starten'
    if (phase === 'idle') return 'Start'
    return isRunning ? 'läuft…' : 'Weiter'
  })()

  const handlePrimaryAction = () => {
    if (phase === 'idle' || phase === 'finished') {
      startTimer()
      return
    }

    if (!isRunning) {
      setIsRunning(true)
    }
  }

  const handleDisplayInteract = () => {
    if (phase === 'idle' || phase === 'finished') {
      startTimer()
      return
    }
    setIsRunning((prev) => !prev)
  }

  const handleCustomChange = (field, value) => {
    setCustomConfig((prev) => ({
      ...prev,
      [field]: value
    }))
  }

  const handleSaveCustom = useCallback(() => {
    saveCustomConfig(customConfig)
    setSaveFeedback('Gespeichert')
    if (saveFeedbackTimeout.current) {
      clearTimeout(saveFeedbackTimeout.current)
    }
    saveFeedbackTimeout.current = setTimeout(() => setSaveFeedback(''), 2500)
  }, [customConfig])

  const handleSkipStage = useCallback(() => {
    if (phase === 'idle' || phase === 'finished') return
    if (phase === 'work') {
      if (activeProgram.restDuration > 0) {
        setPhase('rest')
        setSecondsLeft(activeProgram.restDuration)
      } else {
        advanceSet()
      }
    } else if (phase === 'rest') {
      advanceSet()
    }
  }, [phase, activeProgram, advanceSet])

  const handleRewind = useCallback(() => {
    if (phase === 'idle') return
    setIsRunning(false)

    if (phase === 'rest') {
      setPhase('work')
      setSecondsLeft(activeProgram.workDuration)
    } else if (phase === 'work') {
      setCurrentSet((prev) => {
        if (prev <= 1) {
          setPhase('idle')
          setSecondsLeft(activeProgram.workDuration)
          return 1
        }
        const previousSet = prev - 1
        if (activeProgram.restDuration > 0) {
          setPhase('rest')
          setSecondsLeft(activeProgram.restDuration)
        } else {
          setPhase('work')
          setSecondsLeft(activeProgram.workDuration)
        }
        return previousSet
      })
    } else if (phase === 'finished') {
      setPhase('work')
      setCurrentSet(activeProgram.sets)
      setSecondsLeft(activeProgram.workDuration)
    }
  }, [phase, activeProgram])

  const phaseLabel = {
    idle: 'Bereit',
    work: 'Haltephase',
    rest: 'Pause',
    finished: 'Geschafft'
  }[phase]

  const nextStepLabel = (() => {
    if (phase === 'finished') return 'Alle Sätze geschafft'
    if (phase === 'rest') return 'Nächster Satz gleich starten'
    if (currentSet >= totalSets && phase === 'work') {
      return 'Letzter Satz!'
    }
    return `${totalSets - currentSet + (phase === 'rest' ? 0 : 1)} Sätze verbleibend`
  })()

  const backgroundPhase = !isRunning && phase !== 'idle' ? 'paused' : phase

  useEffect(() => {
    document.body.dataset.phase = backgroundPhase
  }, [backgroundPhase])

  useEffect(() => {
    return () => {
      delete document.body.dataset.phase
    }
  }, [])

  return (
    <div className={`timer-stack ${allowCustom ? '' : 'timer-stack--hero'}`} id="timer">
      <section className="program-section">
        <div className="section-heading">
          <h2>Voreingestellte Modi</h2>
          <p>Perfekt abgestimmt auf typische Therapie-Empfehlungen.</p>
        </div>
        <div className="mode-grid">
          {PRESET_PROGRAMS.map((program) => (
            <ModeCard
              key={program.id}
              mode={program}
              isActive={selectedModeId === program.id}
              onSelect={setSelectedModeId}
            />
          ))}
          {allowCustom ? (
            <button
              className={`mode-card mode-card--custom ${
                selectedModeId === 'custom' ? 'mode-card--active' : ''
              }`}
              type="button"
              onClick={() => setSelectedModeId('custom')}
            >
              <header className="mode-card__header">
                <div>
                  <p className="mode-card__eyebrow">Flexibel</p>
                  <h3>Eigener Modus</h3>
                </div>
                {selectedModeId === 'custom' && (
                  <span className="mode-card__pill">aktiv</span>
                )}
              </header>
              <p className="mode-card__description">
                Bestimme Satzlänge, Pausen und Notizen individuell.
              </p>
              <div className="mode-card__meta">
                <span>{customConfig.workDuration}s halten</span>
                <span>
                  {customConfig.restDuration > 0
                    ? `${customConfig.restDuration}s Pause`
                    : 'keine Pause'}
                </span>
                <span>{customConfig.sets} Sätze</span>
              </div>
            </button>
          ) : (
            <Link className="mode-card mode-card--custom" to="/custom">
              <header className="mode-card__header">
                <div>
                  <p className="mode-card__eyebrow">Eigener Zyklus</p>
                  <h3>Bringe deine Zeiten mit</h3>
                </div>
                <span className="mode-card__pill">neu</span>
              </header>
              <p className="mode-card__description">
                Öffne den Builder, um Haltezeiten, Pausen und Satzzahlen exakt
                einzustellen.
              </p>
              <div className="mode-card__meta">
                <span>Custom Builder</span>
                <span>Notizen inklusive</span>
              </div>
            </Link>
          )}
        </div>
      </section>

      {allowCustom && (
        <section className="custom-section">
          <div className="section-heading">
            <h2>Eigene Einstellungen</h2>
            <p>Alle Angaben in Sekunden. Speichere auch kurze Notizen.</p>
          </div>
          <label className="custom-grid__name">
            Programmname
            <input
              type="text"
              value={customConfig.name}
              onChange={(event) =>
                handleCustomChange('name', event.target.value)
              }
            />
          </label>
          <div className="custom-grid">
            <label>
              Haltezeit (Sekunden)
              <input
                type="number"
                min="5"
                step="5"
                value={customConfig.workDuration}
                onChange={(event) =>
                  handleCustomChange('workDuration', Number(event.target.value))
                }
              />
            </label>
            <label>
              Pausenzeit (Sekunden)
              <input
                type="number"
                min="0"
                step="5"
                value={customConfig.restDuration}
                onChange={(event) =>
                  handleCustomChange('restDuration', Number(event.target.value))
                }
              />
            </label>
            <label>
              Sätze
              <input
                type="number"
                min="1"
                step="1"
                value={customConfig.sets}
                onChange={(event) =>
                  handleCustomChange('sets', Number(event.target.value))
                }
              />
            </label>
            <label className="custom-grid__notes">
              Notizen
              <textarea
                rows="3"
                placeholder="Hinweise vom Arzt, Position, Erinnerungen …"
                value={customConfig.notes}
                onChange={(event) =>
                  handleCustomChange('notes', event.target.value)
                }
              />
            </label>
          </div>
          <div className="custom-actions">
            <button
              className="button button--primary"
              type="button"
              onClick={handleSaveCustom}
            >
              Speichern
            </button>
            {saveFeedback && (
              <span className="custom-actions__feedback">{saveFeedback}</span>
            )}
          </div>
        </section>
      )}

      <section className="timer-section">
        <div className="timer-panel">
          <div className="timer-panel__status">
            <p className="timer-panel__eyebrow">{phaseLabel}</p>
            <h2>{activeProgram.name}</h2>
            <p className="timer-panel__hint">{nextStepLabel}</p>
            {stageLabels?.currentLabel && phase !== 'rest' && (
              <p className="timer-panel__grip">{stageLabels.currentLabel}</p>
            )}
            {phase === 'rest' &&
              stageLabels?.nextLabel &&
              stageLabels.nextLabel !== stageLabels.currentLabel && (
                <p className="timer-panel__grip">
                  Upcoming: {stageLabels.nextLabel}
                </p>
              )}
            <button
              className="button button--ghost button--small timer-panel__sound"
              type="button"
              onClick={toggleSound}
            >
              {soundEnabled ? 'Sound aus' : 'Sound an'}
            </button>
          </div>

          <div
            className="timer-panel__display"
            role="button"
            tabIndex={0}
            onClick={handleDisplayInteract}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                handleDisplayInteract()
              }
            }}
          >
            <p className="timer-panel__phase-text">{phaseActionText}</p>
            <div
              className={`timer-panel__time ${
                phase !== 'idle' &&
                phase !== 'finished' &&
                activeProgram.workDuration > 5 &&
                secondsLeft <= 5
                  ? 'timer-panel__time--warning'
                  : ''
              }`}
            >
              {formatTime(secondsLeft)}
            </div>
            <p>
              Satz {Math.min(currentSet, totalSets)} / {totalSets}
            </p>
            <div className="progress">
              <div
                className="progress__fill"
                style={{ width: `${Math.min(phaseProgress, 1) * 100}%` }}
              />
            </div>
          </div>

          <ul className="timer-panel__summary">
            <li>
              <span>Gesamtdauer</span>
              <strong>{formatTime(totalSeconds)}</strong>
            </li>
            <li>
              <span>Haltezeit</span>
              <strong>{activeProgram.workDuration}s</strong>
            </li>
            <li>
              <span>Pausen</span>
              <strong>
                {activeProgram.restDuration > 0
                  ? `${activeProgram.restDuration}s`
                  : 'keine'}
              </strong>
            </li>
          </ul>

          {activeProgram.notes && (
            <p className="timer-panel__notes">{activeProgram.notes}</p>
          )}

          <div className="timer-panel__controls">
            <div className="timer-panel__controls-row">
              <button
                className="button button--primary"
                type="button"
                onClick={handlePrimaryAction}
                disabled={!canStart || isRunning}
              >
                {primaryActionLabel}
              </button>
              <button
                className="button"
                type="button"
                onClick={() => setIsRunning(false)}
                disabled={!isRunning}
              >
                Pause
              </button>
            </div>
            <button
              className="button button--ghost timer-panel__reset"
              type="button"
              onClick={resetTimer}
            >
              Zurücksetzen
            </button>
            <div className="timer-panel__controls-row timer-panel__controls-row--secondary">
              <button
                className="button button--ghost timer-panel__rewind"
                type="button"
                onClick={handleRewind}
                disabled={phase === 'idle'}
              >
                Zurück
              </button>
              <button
                className="button button--ghost timer-panel__skip"
                type="button"
                onClick={handleSkipStage}
                disabled={phase === 'idle' || phase === 'finished'}
              >
                {phase === 'rest' ? 'Pause überspringen' : 'Satz überspringen'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {!allowCustom && (
        <div className="preset-select">
          <label>
            Programm wählen
            <select
              value={selectedModeId}
              onChange={(event) => setSelectedModeId(event.target.value)}
            >
              {PRESET_PROGRAMS.map((program) => (
                <option key={program.id} value={program.id}>
                  {program.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  )
}

const LandingPage = () => {
  const [menuOpen, setMenuOpen] = useState(false)
  const [overlayVisible, setOverlayVisible] = useState(false)

  useEffect(() => {
    if (menuOpen) {
      setOverlayVisible(true)
      return
    }

    if (overlayVisible) {
      const timeout = setTimeout(() => setOverlayVisible(false), 220)
      return () => clearTimeout(timeout)
    }
  }, [menuOpen, overlayVisible])

  useEffect(() => {
    if (overlayVisible) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }

    return () => {
      document.body.style.overflow = ''
    }
  }, [overlayVisible])

  useEffect(() => {
    if (!menuOpen) return
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen])

  return (
    <div className="landing-shell landing-shell--split">
      <div className="landing-trigger">
        <button
          type="button"
          className={`burger ${menuOpen ? 'burger--open' : ''}`}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((previous) => !previous)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {overlayVisible && (
        <div
          className={`landing-overlay ${
            menuOpen ? '' : 'landing-overlay--closing'
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Menü mit Funktionsübersicht"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className={`landing-overlay__panel ${
              menuOpen ? '' : 'landing-overlay__panel--closing'
            }`}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="landing-overlay__header">
              <div>
                <p className="landing-menu__eyebrow">Menü</p>
                <h3>Aktionen</h3>
              </div>
              <button
                type="button"
                className="button button--ghost landing-overlay__close"
                onClick={() => setMenuOpen(false)}
              >
                Schließen
              </button>
            </header>
            <ul className="overlay-links">
              <li>
                <Link to="/" onClick={() => setMenuOpen(false)}>
                  Übersichts-Timer
                </Link>
              </li>
              <li>
                <Link to="/custom" onClick={() => setMenuOpen(false)}>
                  Custom Builder
                </Link>
              </li>
            </ul>
          </div>
        </div>
      )}

      <div className="landing-content">
        <TimerModule allowCustom={false} />

      </div>
    </div>
  )
}

const CustomBuilderPage = () => (
  <div className="app-shell">
    <div className="timer-nav">
      <Link to="/" className="timer-nav__brand">
        Therapie Timer
      </Link>
      <Link className="button button--ghost" to="/">
        Zur Landing Page
      </Link>
    </div>

    <header className="hero">
      <p className="hero__eyebrow">Eigener Zyklus</p>
      <h1>Baue deine individuellen Halte- und Pausenintervalle.</h1>
      <p className="hero__subline">
        Passe Haltezeit, Pausen, Satzzahl und Notizen exakt nach den Vorgaben
        deiner Therapie an und lass den Timer automatisch durchlaufen.
      </p>
    </header>

    <TimerModule allowCustom defaultModeId="custom" />
  </div>
)

function App() {
  return (
    <div className="app-container">
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/custom" element={<CustomBuilderPage />} />
      </Routes>
    </div>
  )
}

export default App
