import { useRef, useState } from 'react';

export default function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const say = (msg, undoable) => {
    setToast({ msg, undoable });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
  };
  return { toast, say };
}
