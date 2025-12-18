import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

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
          <p className="mode-card__eyebrow">Reha-Programm</p>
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

function App() {
  const [selectedModeId, setSelectedModeId] = useState(
    PRESET_PROGRAMS[0].id
  )
  const [customConfig, setCustomConfig] = useState({
    name: 'Eigene Intervalle',
    description: 'Passe Halte-, Pausenzeit und Sätze individuell an.',
    workDuration: 30,
    restDuration: 20,
    sets: 4,
    notes: ''
  })

  const activeProgram = useMemo(() => {
    if (selectedModeId === 'custom') {
      return { ...customConfig, id: 'custom' }
    }

    return (
      PRESET_PROGRAMS.find((program) => program.id === selectedModeId) ??
      PRESET_PROGRAMS[0]
    )
  }, [selectedModeId, customConfig])

  const [phase, setPhase] = useState('idle') // idle | work | rest | finished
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

  const handleCustomChange = (field, value) => {
    setCustomConfig((prev) => ({
      ...prev,
      [field]: value
    }))
  }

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

  return (
    <div className="app-shell">
      <header className="hero">
        <p className="hero__eyebrow">Reha Timer</p>
        <h1>Halte- und Pausenintervalle automatisiert steuern</h1>
        <p className="hero__subline">
          Wähle einen Modus oder stelle eigene Zeiten ein. Einmal starten und
          die App zählt die kompletten Sätze für dich herunter.
        </p>
      </header>

      <section className="program-section">
        <div className="section-heading">
          <h2>Voreingestellte Modi</h2>
          <p>Perfekt abgestimmt auf typische Reha-Empfehlungen.</p>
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
        </div>
      </section>

      {selectedModeId === 'custom' && (
        <section className="custom-section">
          <div className="section-heading">
            <h2>Eigene Einstellungen</h2>
            <p>Alle Angaben in Sekunden. Speichere auch kurze Notizen.</p>
          </div>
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
        </section>
      )}

      <section className="timer-section">
        <div className="timer-panel">
          <div className="timer-panel__status">
            <p className="timer-panel__eyebrow">{phaseLabel}</p>
            <h2>{activeProgram.name}</h2>
            <p className="timer-panel__hint">{nextStepLabel}</p>
          </div>

          <div className="timer-panel__display">
            <div className="timer-panel__time">{formatTime(secondsLeft)}</div>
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
            <button
              className="button button--ghost"
              type="button"
              onClick={resetTimer}
            >
              Zurücksetzen
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export default App
