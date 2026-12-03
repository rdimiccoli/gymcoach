import { flushSync } from 'react-dom'

/**
 * Il passaggio da una pagina all'altra, animato.
 *
 * Prima la pagina nuova compariva di colpo al posto della vecchia: non si
 * capiva se si era andati avanti o tornati indietro. Ora andando avanti la
 * pagina nuova entra da destra, tornando indietro da sinistra, e passando da
 * una voce all'altra del menu in basso si dissolve. Il menu resta fermo.
 * Dura un quarto di secondo: in palestra niente deve far aspettare.
 *
 * Usa le transizioni del browser (View Transitions): dove non ci sono —
 * iPad e iPhone con Safari più vecchio del 18, per esempio — la pagina
 * cambia come prima, di colpo, e funziona tutto uguale. Lo stesso per chi
 * sul telefono ha chiesto meno movimento. Le animazioni sono in index.css,
 * «IL PASSAGGIO FRA LE PAGINE».
 *
 * `verso`: 'avanti', 'indietro' o 'cambio'. `cambia`: chi cambia pagina.
 */
export function conPassaggio(verso, cambia) {
  const doc = typeof document !== 'undefined' ? document : null
  const fermo = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  if (!doc?.startViewTransition || fermo || doc.visibilityState === 'hidden') { cambia(); return }
  let fatto = false
  const esegui = () => { if (!fatto) { fatto = true; flushSync(cambia) } }
  try {
    doc.documentElement.dataset.passaggio = verso
    const t = doc.startViewTransition(esegui)
    // Se la transizione salta (un'altra parte subito dopo, la pagina va in
    // secondo piano) il cambio di pagina deve succedere lo stesso.
    t.updateCallbackDone.catch(esegui)
    t.finished.catch(() => {}).finally(() => {
      if (doc.documentElement.dataset.passaggio === verso) delete doc.documentElement.dataset.passaggio
    })
  } catch {
    esegui()
  }
}
