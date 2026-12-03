import {useEffect,useState} from 'react';

export function useHowToPlay() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // 初回アクセスチェック
    const hasVisited = localStorage.getItem('thinklab-visited');
    if (!hasVisited) {
      // スプラッシュアニメーション完了後に表示
      const timer = setTimeout(() => {
        setIsOpen(true);
        localStorage.setItem('thinklab-visited', 'true');
      }, 1200); // スプラッシュの800ms + 余裕400ms
      return () => clearTimeout(timer);
    }
  }, []);

  const open = () => setIsOpen(true);
  const close = () => setIsOpen(false);

  return { isOpen, open, close };
}
