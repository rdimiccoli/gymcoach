/**
 * La linea piccola accanto al peso: come è andata, settimana per settimana,
 * in questa scheda. L'ultimo punto, se è di questa settimana, è arancione.
 *
 * Si legge in un colpo d'occhio se una persona sta salendo, è ferma o è
 * scesa, senza aprire il profilo. Con meno di due pesi non c'è niente da
 * disegnare, e lo spazio resta vuoto.
 *
 * `punti`: [{ settimana, kg }] in ordine (vedi andamentoPersona).
 */
export default function MiniLinea({ punti = [], settimana, larghezza = 96, altezza = 36 }) {
  if (punti.length < 2) return <span aria-hidden="true" style={{ width: larghezza, height: altezza, flexShrink: 0 }} />
  const ultimi = punti.slice(-6)
  const pesi = ultimi.map(p => p.kg)
  const minimo = Math.min(...pesi), massimo = Math.max(...pesi)
  const margine = 6
  const x = i => margine + (i * (larghezza - 2 * margine)) / (ultimi.length - 1)
  // Tutti uguali: la linea sta a metà, dritta.
  const y = kg => massimo === minimo ? altezza / 2 : altezza - margine - ((kg - minimo) * (altezza - 2 * margine)) / (massimo - minimo)
  const ultimo = ultimi[ultimi.length - 1]
  const diOggi = ultimo.settimana === settimana
  const descrizione = `Ultime ${ultimi.length} settimane: ${ultimi.map(p => String(p.kg).replace('.', ',')).join(', ')} chili`
  return (
    <svg role="img" aria-label={descrizione} width={larghezza} height={altezza} viewBox={`0 0 ${larghezza} ${altezza}`} style={{ flexShrink: 0 }}>
      <polyline points={ultimi.map((p, i) => `${x(i)},${y(p.kg)}`).join(' ')}
        fill="none" stroke="var(--testo-fioco)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(ultimi.length - 1)} cy={y(ultimo.kg)} r="4.5"
        fill={diOggi ? 'var(--accento)' : 'var(--testo-medio)'} stroke="var(--superficie-modale)" strokeWidth="2" />
    </svg>
  )
}
