/* Charte BTLS pour les rapports PDF (jsPDF + AutoTable).
   Bandeau bleu en haut (« BTLS » + nom complet) et en bas (coordonnées + mentions), titres bleus en Jost (Futura libre),
   tableaux quadrillés une ligne sur deux bleu pâle, filigrane très pâle derrière le texte, mentions légales en pied.
   Usage :
     const y = await BTLSCharte.start(doc, base, {titre, soustitre, infos:[[libellé, valeur], …], surligne: index});
     BTLSCharte.table(doc, {...options autoTable});
     BTLSCharte.finish(doc, 'Titre court pour les pages suivantes');
*/
(function () {
  const C = {
    bleu: [31, 79, 163], rouge: [201, 58, 34], jaune: [250, 230, 78], encre: [36, 39, 46],
    gris: [107, 111, 120], filet: [217, 220, 226], voile: [244, 245, 247], papier: [255, 255, 255],
    zebre: [238, 242, 249], trait: [189, 202, 228]
  };
  const MENTIONS = 'BTLS — Basse Tension Lamberton Solutions · SARLU au capital de 1 000 € · SIRET 995 213 196 00018 · APE 4321A · TVA FR67 995213196 · Décennale SMABTP';
  const PIED1 = 'BTLS — Basse Tension Lamberton Solutions · 724 rue des Pierres Dorées, 69490 Vindry-sur-Turdine';
  const PIED2 = 'SARLU au capital de 1 000 € · SIRET 995 213 196 00018 · APE 4321A · TVA FR67 995213196 · Décennale SMABTP - contact@btls69.fr';
  const COORD = { nom: 'Andy Lamberton', adresse: ['724 rue des Pierres Dorées', '69490 Vindry-sur-Turdine'], tel: '06 65 38 16 18', mail: 'contact@btls69.fr', web: 'btls69.fr' };
  const M = { g: 20, d: 20, w: 170, haut: 40, bas: 22, bandeau: 30, pied: 14 }; // marges en mm
  let cache = null;

  async function b64(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('charte: ' + url);
    const u = new Uint8Array(await r.arrayBuffer());
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  async function load(base) {
    if (cache) return cache;
    const f = n => b64(base + 'charte/' + n);
    const [L, R, Md, fil] = await Promise.all([f('Jost-Light.ttf'), f('Jost-Regular.ttf'), f('Jost-Medium.ttf'),
      f('filigrane-btls.png')]);
    cache = { L, R, Md, fil: 'data:image/png;base64,' + fil };
    return cache;
  }

  function filigrane(doc) {
    // 35 mm de large, centré, un peu sous le milieu : posé avant le contenu de la page.
    const w = 35, h = w * 454 / 500;
    doc.addImage(cache.fil, 'PNG', (210 - w) / 2, (297 - h) / 2 + 8, w, h, 'btls-filigrane', 'FAST');
  }

  // Bandeau bleu en haut (BTLS + coordonnées en blanc) et en bas (mentions légales), sur chaque page
  function bandeaux(doc) {
    doc.setFillColor(...C.bleu);
    doc.rect(0, 0, 210, M.bandeau, 'F');
    doc.rect(0, 297 - M.pied, 210, M.pied, 'F');
    // haut : BTLS et son nom complet à gauche, Andy Lamberton et le site à droite
    texte(doc, 'bold', 28, C.papier); doc.text('BTLS', M.g - 0.6, 17.5, { charSpace: 0.4 });
    texte(doc, 'light', 8.5, C.papier); doc.text('Basse Tension Lamberton Solutions', M.g, 23.5);
    const x = 210 - M.d;
    texte(doc, 'bold', 10, C.papier); doc.text(COORD.nom, x, 15.5, { align: 'right' });
    texte(doc, 'light', 8.5, C.jaune); doc.text(COORD.web, x, 20.5, { align: 'right' });
    // bas : BTLS et l'adresse, puis les mentions légales et le mail
    texte(doc, 'normal', 7.2, C.papier); doc.text(PIED1, 105, 297 - M.pied + 5.6, { align: 'center' });
    texte(doc, 'light', 6.4, C.papier); doc.text(PIED2, 105, 297 - M.pied + 10, { align: 'center' });
  }

  function texte(doc, font, size, color) { doc.setFont('Jost', font); doc.setFontSize(size); doc.setTextColor(...color); }

  async function start(doc, base, o) {
    const a = await load(base);
    doc.addFileToVFS('Jost-Light.ttf', a.L); doc.addFont('Jost-Light.ttf', 'Jost', 'light');
    doc.addFileToVFS('Jost-Regular.ttf', a.R); doc.addFont('Jost-Regular.ttf', 'Jost', 'normal');
    doc.addFileToVFS('Jost-Medium.ttf', a.Md); doc.addFont('Jost-Medium.ttf', 'Jost', 'bold'); // « gras » = Jost Medium
    doc.setProperties({ title: o.titre || 'Document BTLS', author: 'BTLS — Andy Lamberton', creator: 'BTLS — Basse Tension Lamberton Solutions', subject: 'Document BTLS — reproduction interdite sans accord' });
    // filigrane derrière le contenu de chaque page, y compris celles qu'ajoutent les tableaux
    filigrane(doc);
    doc.internal.events.subscribe('addPage', () => filigrane(doc));

    bandeaux(doc);
    doc.internal.events.subscribe('addPage', () => bandeaux(doc));

    // Titre et sous-titre
    let y = 47;
    texte(doc, 'bold', 21, C.bleu); doc.text(o.titre, M.g, y);
    if (o.soustitre) { y += 7; texte(doc, 'light', 11.5, C.gris); doc.text(o.soustitre, M.g, y, { maxWidth: M.w }); }

    // Infos sans cadre : petit libellé gris au-dessus de la valeur
    if (o.infos && o.infos.length) {
      y += 12;
      const cw = M.w / o.infos.length; let bas = y;
      o.infos.forEach(([lib, val], i) => {
        const cx = M.g + i * cw;
        texte(doc, 'light', 8, C.gris); doc.text(lib, cx, y);
        texte(doc, 'normal', 10, C.encre);
        const lignes = doc.splitTextToSize(String(val || '-'), cw - 6);
        if (o.surligne === i) surligne(doc, lignes[0], cx, y + 5.2, 10);
        doc.text(lignes, cx, y + 5.2);
        bas = Math.max(bas, y + 5.2 + (lignes.length - 1) * 4.6);
      });
      y = bas;
    }
    texte(doc, 'normal', 10, C.encre);
    return y + 12;
  }

  function surligne(doc, txt, x, y, size) {
    // coup de surligneur jaune sous le bas des lettres, légèrement de travers
    const w = doc.getTextWidth(txt), p = size * 0.25 * 0.3528, b = 0.3, h = size * 0.62 * 0.3528;
    doc.setFillColor(...C.jaune);
    doc.lines([[w + 2 * p, -0.2], [-0.3 * p, -h], [-(w + 1.5 * p), -0.3]], x - p, y + b, [1, 1], 'F', true);
  }

  // Tableau : quadrillage complet, en-tête bleu (rouge pour un tableau d'alertes) texte blanc, une ligne sur deux en bleu très pâle.
  function table(doc, o) {
    const alerte = o.headStyles && JSON.stringify(o.headStyles.fillColor) === JSON.stringify([228, 0, 43]);
    const t = Object.assign({}, o, {
      theme: 'grid',
      styles: Object.assign({ font: 'Jost', fontStyle: 'normal', textColor: C.encre, cellPadding: { top: 1.6, bottom: 1.6, left: 1.4, right: 1.4 },
        lineColor: C.trait, lineWidth: 0.15 }, o.styles || {}),
      headStyles: { font: 'Jost', fontStyle: 'bold', textColor: C.papier, fillColor: alerte ? C.rouge : C.bleu, lineColor: alerte ? C.rouge : C.bleu, lineWidth: 0.15 },
      bodyStyles: { fillColor: false },
      alternateRowStyles: { fillColor: C.zebre }, rowPageBreak: 'avoid',
      margin: Object.assign({ top: M.haut, bottom: M.bas }, o.margin || {}),
      didParseCell: c => { if (o.didParseCell) o.didParseCell(c); }
    });
    if (o.styles && o.styles.fillColor) { t.alternateRowStyles = {}; t.bodyStyles = {}; } // tableau d'alertes : sa teinte prime
    // la police des colonnes « courier » reste (numéros de série lisibles)
    doc.autoTable(t);
  }

  // Pied : mentions légales et numéro de page dans le bandeau du bas ; rappel discret du titre sous le bandeau des pages suivantes.
  function finish(doc, rappel) {
    const np = doc.getNumberOfPages();
    for (let i = 1; i <= np; i++) {
      doc.setPage(i);
      if (i > 1 && rappel) { texte(doc, 'light', 8, C.gris); doc.text(rappel, M.g, 36); }
      texte(doc, 'normal', 7.5, C.papier); doc.text(String(i), 210 - M.d, 297 - M.pied / 2 + 1.2, { align: 'right' });
    }
  }

  window.BTLSCharte = { C, M, MENTIONS, start, table, finish, surligne, texte };
})();
