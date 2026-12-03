import StrisciaSenzaRete from './StrisciaSenzaRete'
import { Icona } from './Icone'

/**
 * La barra in cima alle schermate: indietro, titolo, sottotitolo.
 *
 * `destra`: cosa mettere a destra al posto del logo, per esempio l'anello
 * dei pesi segnati nella seduta.
 */

export default function TopBar({ title, subtitle, onBack, destra = null }) {
  return (
    <>
    <div style={{
      padding: '10px 18px 10px',
      display: 'flex', alignItems: 'center', gap: '12px',
      borderBottom: '1px solid var(--sup-alta)',
      flexShrink: 0,
      background: 'rgba(10,10,10,0.95)',
      backdropFilter: 'blur(20px)',
    }}>
      {onBack && (
        <button type="button" onClick={onBack} aria-label="Indietro" style={{
          background: 'var(--sup-alta)',
          border: '1px solid var(--bordo)',
          borderRadius: 'var(--r-xl)',
          width: '44px', height: '44px', padding: 0,
          color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0, cursor: 'pointer',
        }}><Icona nome="indietro" size={22} spessore={2.4} /></button>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontFamily: 'Barlow Condensed, sans-serif',
          fontSize: '20px', fontWeight: '700',
          color: '#fff', letterSpacing: '1px',
          textTransform: 'uppercase',
        }}>{title}</div>
        {subtitle && <div style={{ color: 'var(--testo-debole)', fontSize: '13px', marginTop: '1px', letterSpacing: '0.5px' }}>{subtitle}</div>}
      </div>
      {destra ?? <img src="/logo_OAD.png" alt="OAD" style={{ height: '32px', mixBlendMode: 'screen', flexShrink: 0, opacity: 0.85 }} />}
    </div>
    {/* Senza rete, subito sotto il titolo: si sa di quando sono i dati. */}
    <StrisciaSenzaRete />
    </>
  )
}
