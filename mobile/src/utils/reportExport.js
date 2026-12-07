import { t } from '../i18n.js';
export function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function csvCell(value) { return `"${String(value ?? '').replace(/"/g, '""')}"`; }
function rows(report) {
  return [
    [t('Từ'), report.from], [t('Đến'), report.to], [t('Tổng bản ghi'), report.total],
    [t('Nhiệt độ trung bình (°C)'), report.temperature.average], [t('Nhiệt độ thấp nhất (°C)'), report.temperature.min], [t('Nhiệt độ cao nhất (°C)'), report.temperature.max],
    [t('Độ ẩm trung bình (%)'), report.humidity.average], [t('Độ ẩm thấp nhất (%)'), report.humidity.min], [t('Độ ẩm cao nhất (%)'), report.humidity.max],
    [t('Lượt chuyển động false→true'), report.motionEvents], [t('Số mẫu PIR=true (không phải số lượt)'), report.motionSamples],
    [t('Cảnh báo bắt đầu trong kỳ'), report.alerts.total], [t('Đang hoạt động'), report.alerts.active], [t('Đã kết thúc'), report.alerts.resolved],
  ];
}
export function reportCsv(report) {
  const data = [['SMARTSTORE', t('BÁO CÁO THEO KỲ')], ...rows(report), [t('Ghi chú'), report.note], [],
    [t('Thời gian bucket (UTC)'), t('Nhiệt độ trung bình (°C)'), t('Độ ẩm trung bình (%)'), t('Số bản ghi')],
    ...report.series.map(row => [row.receivedAt, row.temperature, row.humidity, row.count])];
  return '\uFEFF' + data.map(row => row.map(csvCell).join(',')).join('\r\n');
}
export function reportHtml(report) {
  const table = values => values.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell ?? '--')}</td>`).join('')}</tr>`).join('');
  return t('<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;padding:24px;color:#18233b}h1{color:#0866e8}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #e4ecf7;padding:8px;text-align:left}h2{margin-top:24px}p{font-size:12px;line-height:1.6}</style></head><body><h1>SmartStore — Báo cáo cảm biến</h1><table>{0}</table><p>{1}</p><h2>Chuỗi số đo tổng hợp</h2><table><tr><th>Thời gian UTC</th><th>°C trung bình</th><th>% trung bình</th><th>Số mẫu</th></tr>{2}</table></body></html>', table(rows(report)), escapeHtml(report.note), table(report.series.map(row => [row.receivedAt, row.temperature, row.humidity, row.count])));
}