import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/overlays.css'
import './styles/help-page.css'
import { HowToPlayContent } from './components/HowToPlay'

createRoot(document.getElementById('root')!).render(
  <main className="help-page modal-body">
    <h1>ThinkLabのプレイ方法</h1>
    <HowToPlayContent isOpen />
    {window.parent === window && <a href="./">ThinkLabを開く</a>}
  </main>,
)
