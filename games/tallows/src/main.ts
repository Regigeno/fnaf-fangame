import '@fontsource/im-fell-english-sc/latin-400.css';
import '@fontsource/im-fell-english/latin-400.css';
import '@fontsource/im-fell-english/latin-400-italic.css';
import '@fontsource/share-tech-mono/latin-400.css';
import './ui/style.css';
import { AudioEngine } from './audio/audio';
import { Game } from './game/game';
import { View } from './gfx/view';
import { UI } from './ui/ui';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const game = new Game();

game.boot(() => new View(canvas), () => new AudioEngine()).catch((e: unknown) => {
  console.error(e);
  document.getElementById('ui')!.replaceChildren();
  new UI().fatal('The house will not open', 'This game needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration turned on.');
});

if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;
