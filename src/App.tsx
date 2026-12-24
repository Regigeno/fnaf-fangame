import React, { useCallback, useState } from 'react';
import { GameOverScreen } from './components/GameOverScreen';
import { GameView } from './components/GameView';
import { IntroNewspaper } from './components/IntroNewspaper';
import { TitleScreen } from './components/TitleScreen';
import { VictoryScreen } from './components/VictoryScreen';
import { DifficultyMode, GameState } from './game/types';

type Screen = 'title' | 'intro' | 'game' | 'gameover' | 'victory';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<Screen>('title');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('standard');
  const [completedStandard, setCompletedStandard] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('alderbrook_survived') === '1';
    } catch {
      return false;
    }
  });
  const [finalState, setFinalState] = useState<GameState | null>(null);
  const [runKey, setRunKey] = useState(0);

  const handleStartFromTitle = useCallback((mode: DifficultyMode) => {
    setDifficulty(mode);
    setScreen('intro');
  }, []);

  const handleBeginShift = useCallback(() => {
    setRunKey((k) => k + 1);
    setScreen('game');
  }, []);

  const handleGameOver = useCallback((state: GameState) => {
    setFinalState(state);
    setScreen('gameover');
  }, []);

  const handleVictory = useCallback((state: GameState) => {
    setFinalState(state);
    setCompletedStandard(true);
    try {
      window.localStorage.setItem('alderbrook_survived', '1');
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
    setScreen('victory');
  }, []);

  const handleRetry = useCallback(() => {
    setRunKey((k) => k + 1);
    setScreen('game');
  }, []);

  const handlePlayHardMode = useCallback((mode: DifficultyMode) => {
    setDifficulty(mode);
    setRunKey((k) => k + 1);
    setScreen('game');
  }, []);

  if (screen === 'title') {
    return (
      <TitleScreen
        onStartShift={handleStartFromTitle}
        completedStandard={completedStandard}
      />
    );
  }

  if (screen === 'intro') {
    return (
      <IntroNewspaper
        difficulty={difficulty}
        onContinue={handleBeginShift}
        onBack={() => setScreen('title')}
      />
    );
  }

  if (screen === 'game') {
    return (
      <GameView
        key={runKey}
        difficulty={difficulty}
        onGameOver={handleGameOver}
        onVictory={handleVictory}
        onQuitToTitle={() => setScreen('title')}
      />
    );
  }

  if (screen === 'gameover' && finalState) {
    return (
      <GameOverScreen
        finalState={finalState}
        onRetry={handleRetry}
        onTitle={() => setScreen('title')}
      />
    );
  }

  if (screen === 'victory' && finalState) {
    return (
      <VictoryScreen
        finalState={finalState}
        onPlayHardMode={handlePlayHardMode}
        onTitle={() => setScreen('title')}
      />
    );
  }

  return null;
};
