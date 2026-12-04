/**
 * Icone della barra di navigazione.
 *
 * Prima erano i caratteri Unicode ⬡ ◈ ◷ ◍ ◎: non sono icone, sono glifi
 * tipografici. Rendono diversi su ogni telefono, alcuni Android li disegnano
 * con lo spessore sbagliato, e sembrano segnaposto in attesa di quelle vere.
 *
 * Disegnate tutte sulla stessa griglia 24×24 con lo stesso spessore, così in
 * fila hanno lo stesso peso ottico. `currentColor` le fa seguire il colore del
 * contenitore, quindi obbediscono al token --accento come tutto il resto.
 */

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
}

export function IconaHome({ size = 23 }) {
  return (
    <svg {...base} width={size} height={size}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20h13V9.5" />
    </svg>
  )
}

export function IconaSchede({ size = 23 }) {
  return (
    <svg {...base} width={size} height={size}>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h4" />
    </svg>
  )
}

export function IconaTurni({ size = 23 }) {
  return (
    <svg {...base} width={size} height={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.5l3.5 2" />
    </svg>
  )
}

export function IconaAtleti({ size = 23 }) {
  return (
    <svg {...base} width={size} height={size}>
      <circle cx="9.5" cy="8" r="3.4" />
      <path d="M3.5 20c0-3.3 2.7-5.6 6-5.6s6 2.3 6 5.6" />
      <path d="M17 11.2a2.6 2.6 0 1 0-1.6-4.7" />
      <path d="M18 20c0-2.2-.6-3.9-1.7-5" />
    </svg>
  )
}

/**
 * Ingranaggio delle impostazioni.
 *
 * Prima era un cerchietto con otto raggi: sullo schermo si leggeva come un
 * sole, cioè come la luminosità, non come le impostazioni.
 *
 * Sei denti e non otto: a 23px, che è la misura vera nella barra, gli otto
 * denti si impastano e restano una macchia tonda. Con sei i denti hanno lo
 * spazio per vedersi anche in grigio, quando la voce è spenta.
 */
export function IconaImpostazioni({ size = 23 }) {
  return (
    <svg {...base} width={size} height={size}>
      <path d="M21.74 9.75L21.74 14.25L18.48 14.36L17.29 16.44L18.82 19.31L14.92 21.56L13.2 18.8L10.8 18.8L9.08 21.56L5.18 19.31L6.71 16.44L5.52 14.36L2.26 14.25L2.26 9.75L5.52 9.64L6.71 7.56L5.18 4.69L9.08 2.44L10.8 5.2L13.2 5.2L14.92 2.44L18.82 4.69L17.29 7.56L18.48 9.64Z" />
      <circle cx="12" cy="12" r="2.9" />
    </svg>
  )
}

/**
 * Occhio per mostrare/nascondere la password.
 * Prima era la sequenza emoji 👁‍🗨, che ha un supporto pessimo: su molti
 * dispositivi si spezza e si vede un occhio seguito da un fumetto.
 */
export function IconaOcchio({ size = 20, barrato = false }) {
  return (
    <svg {...base} width={size} height={size}>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="2.8" />
      {barrato && <path d="M4 20 20 4" />}
    </svg>
  )
}

/**
 * Tutte le altre icone, per nome: <Icona nome="cestino" />.
 *
 * Prendono il posto delle emoji (📮 🧹 🗑 ⚡ 🔄 …). Un'emoji cambia aspetto
 * da iPhone ad Android, e accanto al testo arancione e bianco dell'app
 * sembra un adesivo appiccicato. Queste sono disegnate tutte allo stesso
 * modo delle icone della barra in basso: stessa griglia, stesso tratto, e il
 * colore del testo che hanno intorno.
 *
 * Le emoji che il coach sceglie come faccina del profilo restano emoji: lì
 * sono una scelta sua, non un pezzo dell'app.
 */
const ICONE = {
  segnalazioni: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></>,
  ordine: <><path d="M4 6h16M4 12h11M4 18h6" /><path d="M15 17l2 2 4-4" /></>,
  cruscotto: <><path d="M3 20h18" /><path d="M5 20v-8M10 20V5M15 20v-6M20 20V9" /></>,
  copie: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  record: <><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" /><path d="M12 13v4M8 21h8M9 17h6" /></>,
  senzaRete: <><path d="M2 8.8a15 15 0 0 1 4.2-2.6M9.5 5.2A15 15 0 0 1 22 8.8M5 12.5a10 10 0 0 1 3.5-2M13 9.9a10 10 0 0 1 6 2.6M8.5 16a5 5 0 0 1 7 0" /><path d="M12 20h.01" /><path d="M3 3l18 18" /></>,
  circuito: <><path d="M20 12a8 8 0 0 1-14 5.3" /><path d="M4 12a8 8 0 0 1 14-5.3" /><path d="M18 3v4h-4M6 21v-4h4" /></>,
  superserie: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  nota: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5" /><path d="M9 13h7M9 17h5" /></>,
  modifica: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></>,
  ancheIo: <><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0" /><path d="M19 8v6M16 11h6" /></>,
  problema: <><rect x="7" y="8" width="10" height="13" rx="5" /><path d="M12 11v10M9.5 5l1.5 2.5M14.5 5 13 7.5M3 14h4M17 14h4M4 9l3 2M20 9l-3 2M4 20l3-2M20 20l-3-2" /></>,
  idea: <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></>,
  cestino: <><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /><path d="M10 11v6M14 11v6" /></>,
  condividi: <><path d="M12 3v12" /><path d="M7 8l5-5 5 5" /><path d="M5 14v6h14v-6" /></>,
  scarica: <><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 20h14" /></>,
  calendario: <><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></>,
  spunta: <path d="M5 12l5 5 9-10" />,
  chiudi: <path d="M6 6l12 12M18 6 6 18" />,
  attenzione: <><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></>,
  bandiera: <><path d="M5 21V4" /><path d="M5 4h12l-2 4 2 4H5" /></>,
  copia: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
  orologio: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2" /><path d="M9 2h6" /></>,
  avanti: <path d="M9 6l6 6-6 6" />,
  indietro: <path d="M15 18l-6-6 6-6" />,
  su: <path d="M12 19V5M6 11l6-6 6 6" />,
  giu: <path d="M12 5v14M6 13l6 6 6-6" />,
  apri: <path d="M6 9l6 6 6-6" />,
  piu: <path d="M12 5v14M5 12h14" />,
  foto: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  microfono: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  lucchetto: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  impronta: <><path d="M12 11v4" /><path d="M8.5 11a3.5 3.5 0 0 1 7 0v2.5" /><path d="M5.5 12a6.5 6.5 0 0 1 13 0v3" /><path d="M9.5 21c-.9-1.8-1.6-4-1.6-6.5" /><path d="M14.5 21c.6-1.6 1-3.6 1-5.5" /></>,
  attesa: <path d="M7 3h10M7 21h10M8 3c0 6 8 6 8 9s-8 3-8 9M16 3c0 6-8 6-8 9s8 3 8 9" />,
  gioca: <path d="M7 4l13 8-13 8z" />,
  pausa: { disegno: <path d="M8 5v14M16 5v14" />, spessore: 3 },
  carica: <><path d="M12 15V3" /><path d="M7 8l5-5 5 5" /><path d="M5 20h14" /></>,
  // Il megafono: un annuncio, «cosa c'è di nuovo». (La stellina che c'era
  // qui prima Ruggiero non la vuole vedere: vedi CLAUDE.md.)
  annuncio: <><path d="M4 10v4a1 1 0 0 0 1 1h2l6 4V5L7 9H5a1 1 0 0 0-1 1z" /><path d="M17 9a4 4 0 0 1 0 6" /></>,
  esci: <><path d="M14 4h5v16h-5" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h10" /></>,
  // Tre puntini in fila, per il menu delle azioni: punti, non tratti.
  puntini: { disegno: <path d="M5 12h.01M12 12h.01M19 12h.01" />, spessore: 3.6 },
}

export function Icona({ nome, size = 22, spessore, style }) {
  const voce = ICONE[nome]
  if (!voce) return null
  const disegno = voce.disegno ?? voce
  return (
    <svg {...base} width={size} height={size} strokeWidth={spessore ?? voce.spessore ?? base.strokeWidth}
      style={{ flexShrink: 0, ...style }}>
      {disegno}
    </svg>
  )
}

/**
 * Un'icona dentro una riga di testo, al posto dell'emoji davanti a una
 * parola: «🗑 SÌ, ELIMINA» → <IconaTesto nome="cestino" />SÌ, ELIMINA.
 * Sta sulla riga del testo e ne prende il colore.
 */
export function IconaTesto({ nome, size = 18 }) {
  return <Icona nome={nome} size={size} style={{ display: 'inline-block', verticalAlign: '-0.2em', marginRight: '0.4em' }} />
}

/** Per i test e per chi deve sapere se un nome è un'icona o un'emoji. */
export const nomiIcone = Object.keys(ICONE)
