const API_URL = 'https://pbjpxuoorlphwveykgny.supabase.co/rest/v1/rpc/dashboard_json';
const API_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBianB4dW9vcmxwaHd2ZXlrZ255Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYyNzcxNzAsImV4cCI6MjEwMTg1MzE3MH0.Ws-gPeP3-9_76QUZoAAcajg01x0fvuQ5zB_RIG0BBek';

let data = null, selectedDate = '2026-05-31', dailyChart, donutChart, barChart;

document.addEventListener('DOMContentLoaded', () => { setupEvents(); fetchData(); });

function setupEvents() {
  document.getElementById('datePicker')?.addEventListener('change', e => { selectedDate = e.target.value; updateDate(selectedDate); });
  document.getElementById('refreshBtn')?.addEventListener('click', fetchData);
  document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    b.classList.add('active');
    updateMetric(b.dataset.metric);
  }));
  document.getElementById('simTypeFilter')?.addEventListener('change', e => renderDonut(e.target.value));
  document.getElementById('searchLeaderboard')?.addEventListener('input', renderTable);
  document.getElementById('sortLeaderboard')?.addEventListener('change', renderTable);
}

async function fetchData() {
  try {
    const res = await fetch(API_URL, { method: 'POST', headers: { 'apikey': API_KEY, 'Authorization': `Bearer ${API_KEY}`, 'Content-Type': 'application/json' }, body: '{}' });
    const json = await res.json();
    data = (Array.isArray(json) && json[0]?.dashboard_data) ? json[0].dashboard_data : (json.dashboard_data || json);
    renderAll();
  } catch (err) { console.error('API Error:', err); }
}

function renderAll() {
  if (!data) return;
  const mtd = data.month_mtd || { revenue: 0, orders: 0 };
  document.getElementById('mtdRevenue').textContent = fmtINR(mtd.revenue);
  document.getElementById('mtdOrders').textContent = fmtNum(mtd.orders);

  const reps = [...(data.daily_leaderboard || [])].sort((a, b) => b.target_percent - a.target_percent);
  if (reps[0]) {
    document.getElementById('performerName').textContent = reps[0].sales_rep;
    document.getElementById('performerTarget').textContent = `${reps[0].target_percent.toFixed(1)}%`;
    document.getElementById('performerMtdRev').textContent = `MTD: ${fmtINR(reps[0].mtd_revenue)}`;
  }

  updateDate(selectedDate);
  renderLine();
  renderDonut('all');
  renderBar();
  renderTable();
}

function updateDate(dateStr) {
  if (!data) return;
  const day = (data.daily_summary || []).find(d => d.date === dateStr) || (dateStr === '2026-05-31' ? data.today_performance : { revenue: 0, orders: 0 });
  const rev = day?.revenue || 0, ord = day?.orders || 0;
  const d = new Date(dateStr).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  
  document.getElementById('todayRevLabel').textContent = `Revenue (${d})`;
  document.getElementById('todayOrdersLabel').textContent = `Orders (${d})`;
  document.getElementById('todayRevenue').textContent = fmtINR(rev);
  document.getElementById('todayOrders').textContent = fmtNum(ord);
  document.getElementById('todayAOV').textContent = fmtINR(ord > 0 ? rev / ord : 0);
}

function fmtINR(n) { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n || 0); }
function fmtNum(n) { return new Intl.NumberFormat('en-IN').format(n || 0); }

function renderLine() {
  const ctx = document.getElementById('dailyRevenueChart');
  if (!ctx) return;
  const list = data.daily_summary || [];
  if (dailyChart) dailyChart.destroy();
  dailyChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: list.map(i => i.date.split('-')[2] + ' May'),
      datasets: [
        { label: 'Revenue (₹)', data: list.map(i => i.revenue), borderColor: '#175cd3', backgroundColor: 'rgba(23, 92, 211, 0.03)', fill: true, tension: 0.1, borderWidth: 2, pointRadius: 2, yAxisID: 'y' },
        { label: 'Orders', data: list.map(i => i.orders), borderColor: '#0e9384', borderDash: [4, 4], fill: false, tension: 0.1, borderWidth: 2, pointRadius: 2, yAxisID: 'y1' }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      onClick: (e, el) => { if (el[0] && list[el[0].index]) { selectedDate = list[el[0].index].date; document.getElementById('datePicker').value = selectedDate; updateDate(selectedDate); } },
      plugins: { legend: { display: true, position: 'top', align: 'end', labels: { color: '#344054', font: { family: 'Inter', size: 11 }, boxWidth: 10, usePointStyle: true } } },
      scales: { x: { grid: { display: false }, ticks: { color: '#667085', font: { size: 11 } } }, y: { position: 'left', grid: { color: '#f2f4f7' }, ticks: { color: '#667085', callback: v => '₹' + (v / 1000).toFixed(0) + 'k' } }, y1: { position: 'right', grid: { display: false }, ticks: { color: '#0e9384' } } }
    }
  });
}

function updateMetric(m) {
  if (!dailyChart) return;
  if (m === 'both') { dailyChart.show(0); dailyChart.show(1); }
  else if (m === 'revenue') { dailyChart.show(0); dailyChart.hide(1); }
  else { dailyChart.hide(0); dailyChart.show(1); }
}

function renderDonut(filter) {
  const ctx = document.getElementById('topDestinationsChart');
  if (!ctx) return;
  let items = data.top_destinations || [];
  if (filter === 'esim') items = items.filter(d => d.destination.toLowerCase().includes('esim'));
  if (filter === 'plastic') items = items.filter(d => d.destination.toLowerCase().includes('plastic'));
  const top = items.slice(0, 6);
  if (donutChart) donutChart.destroy();
  donutChart = new Chart(ctx, {
    type: 'doughnut',
    data: { labels: top.map(i => i.destination.length > 24 ? i.destination.substring(0, 22) + '...' : i.destination), datasets: [{ data: top.map(i => i.orders), backgroundColor: ['#175cd3', '#0e9384', '#d97706', '#6941c6', '#dd2590', '#475467'], borderWidth: 1, borderColor: '#fff' }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: '#344054', font: { size: 11 }, usePointStyle: true } } }, cutout: '68%' }
  });
}

function renderBar() {
  const ctx = document.getElementById('monthlyPerformanceChart');
  if (!ctx) return;
  const list = data.monthly_summary || [];
  if (barChart) barChart.destroy();
  barChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: list.map(i => i.month),
      datasets: [
        { label: 'Revenue (₹)', data: list.map(i => i.revenue), backgroundColor: '#175cd3', borderRadius: 4, yAxisID: 'y' },
        { label: 'Orders', data: list.map(i => i.orders), backgroundColor: '#0e9384', borderRadius: 4, yAxisID: 'y1' }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: 'top', align: 'end', labels: { color: '#344054', font: { size: 11 }, usePointStyle: true } } },
      scales: { x: { grid: { display: false } }, y: { position: 'left', grid: { color: '#f2f4f7' }, ticks: { callback: v => '₹' + (v / 1000).toFixed(0) + 'k' } }, y1: { position: 'right', grid: { display: false } } }
    }
  });
}

function renderTable() {
  const tbody = document.getElementById('leaderboardTbody');
  if (!tbody || !data) return;
  let list = data.daily_leaderboard || [];
  const q = (document.getElementById('searchLeaderboard')?.value || '').toLowerCase();
  if (q) list = list.filter(r => r.sales_rep.toLowerCase().includes(q));
  const sort = document.getElementById('sortLeaderboard')?.value || 'target_percent';
  list.sort((a, b) => (b[sort] || 0) - (a[sort] || 0));

  tbody.innerHTML = list.length === 0 ? '<tr><td colspan="8" style="text-align:center;color:#667085;padding:16px;">No reps found</td></tr>' : list.map((r, i) => `
    <tr>
      <td style="font-weight:600;color:#667085;">#${i + 1}</td>
      <td><strong>${r.sales_rep}</strong></td>
      <td class="tr">${r.day_orders}</td>
      <td class="tr">${fmtINR(r.day_revenue)}</td>
      <td class="tr">${r.mtd_orders}</td>
      <td class="tr">${fmtINR(r.mtd_revenue)}</td>
      <td class="tr">${fmtINR(r.arpu)}</td>
      <td>
        <div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:600;"><span>${r.target_percent.toFixed(1)}%</span><span style="color:#667085;">Target: ${r.target}</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.min(r.target_percent, 100)}%;"></div></div>
      </td>
    </tr>
  `).join('');
}
