import { useEffect, useRef } from 'react';

/**
 * Garante que o efeito avise a camada quando terminar, mesmo se a animação
 * visual falhar. Assim nenhuma instância fica presa na tela para sempre.
 *
 * @param {() => void} onDone
 * @param {number} duration ms
 * @param {number} delay ms (opcional)
 */
export const useAnimationDone = (onDone, duration = 1600, delay = 0) => {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timer = setTimeout(() => {
      if (doneRef.current) doneRef.current();
    }, Math.max(0, delay) + Math.max(0, duration));
    return () => clearTimeout(timer);
  }, [delay, duration]);
};

export default useAnimationDone;
