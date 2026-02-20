export default {
  model: 'paper_sizes',
  noupdate: true,
  records: [
    { xmlid: 'paper_a4', name: 'A4', code: 'a4', width: 210, height: 297, isDefault: true, isSystem: true },
    { xmlid: 'paper_a3', name: 'A3', code: 'a3', width: 297, height: 420, isSystem: true },
    { xmlid: 'paper_a5', name: 'A5', code: 'a5', width: 148, height: 210, isSystem: true },
    { xmlid: 'paper_letter', name: 'Letter', code: 'letter', width: 215.9, height: 279.4, isSystem: true },
    { xmlid: 'paper_legal', name: 'Legal', code: 'legal', width: 215.9, height: 355.6, isSystem: true },
    { xmlid: 'paper_b5', name: 'B5', code: 'b5', width: 176, height: 250, isSystem: true },
  ],
}
