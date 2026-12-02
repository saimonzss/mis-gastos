// Fixed categories. Copy matches docs/maqueta.html.
export const CATEGORIES = [
  { key: 'super', name: 'Supermercado', needsNote: false },
  {
    key: 'subs', name: 'Suscripciones', kind: 'Suscripción', needsNote: true, hint: 'Escribís cuál es',
    question: '¿Qué suscripción es?', questionHint: 'Escribí el nombre del servicio',
    label: 'Por ejemplo: Netflix, Google, Spotify', defaults: ['Netflix', 'Google', 'Spotify', 'YouTube'],
  },
  { key: 'sal', name: 'Salidas', needsNote: false },
  {
    key: 'otr', name: 'Otros', kind: 'Otros', needsNote: true, hint: 'Escribís qué fue',
    question: '¿Qué fue?', questionHint: 'Escribilo para acordarte después',
    label: 'Por ejemplo: farmacia, regalo, arreglo', defaults: [],
  },
];

export const catByKey = (key) => CATEGORIES.find((c) => c.key === key);
