// Ficha abierta en una página. Se puede abrir desde fuera con «?ficha=<id>» en la dirección
// (por ejemplo, «Ir al apartado» desde Planificación).
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

export function useFichaSeleccionada(): [string | null, (id: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<string | null>(() => params.get('ficha'));
  const elegir = (id: string | null) => {
    setSelected(id);
    if (params.has('ficha')) setParams({}, { replace: true });
  };
  return [selected, elegir];
}
