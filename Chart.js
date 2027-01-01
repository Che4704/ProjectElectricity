let devices = [];
let historyData = JSON.parse(localStorage.getItem("historyData")) || [];
let historyChart;

const ctx = document.getElementById('myChart').getContext('2d');
const myChart = new Chart(ctx, {
    type: 'line',
    data: {
        labels: historyData.map(d => d.month) || [],
        datasets: [{
            label: 'Usage',
            data: historyData.map(d => d.totalKWh) || [],
            borderColor: '#ff6ec7',
            backgroundColor: 'rgba(255,110,199,0.2)',
            tension: 0.4
        }]
    },
    options: {
        plugins: {
            legend: {
                labels: { color: '#fff' }
            }
        },
        scales: {
            x: { ticks: { color: '#fff' } },
            y: { ticks: { color: '#fff' } }
        }
    }
});


// เพิ่มอุปกรณ์
function addDevice() {
  let name = document.getElementById("deviceName").value.trim();
  let watt = parseFloat(document.getElementById("power").value);
  let hours = parseFloat(document.getElementById("hours").value);
  let days = parseFloat(document.getElementById("days").value);
  let rate = parseFloat(document.getElementById("rate").value);

  if (!name || isNaN(watt) || isNaN(hours) || isNaN(days)) {
    alert("กรุณากรอกข้อมูลให้ครบถ้วน");
    return;
  }

  let kWh = (watt * hours * days) / 1000;
  let cost = kWh * rate;

  devices.push({ name, watt, hours, days, kWh, cost });
  drawDeviceTable();
  calcSummary();
  clearDeviceForm();
}

// วาดตารางอุปกรณ์
function drawDeviceTable() {
  let tbody = document.querySelector("#deviceTable tbody");
  tbody.innerHTML = "";
  devices.forEach((d, i) => {
    tbody.innerHTML += `
      <tr>
        <td>${d.name}</td>
        <td>${d.watt}</td>
        <td>${d.hours}</td>
        <td>${d.days}</td>
        <td>${d.kWh.toFixed(2)}</td>
        <td>${d.cost.toFixed(2)}</td>
        <td><button onclick="removeDevice(${i})">ลบ</button></td>
      </tr>
    `;
  });
}

function viewMonth(index) {
  const d = historyData[index];
  alert(`เดือน: ${d.month}\nรวมการใช้ไฟ: ${d.totalKWh.toFixed(2)} kWh\nค่าไฟ: ${d.totalCost.toFixed(2)} บาท`);
}


// ลบอุปกรณ์
function removeDevice(index) {
  if (!confirm(`คุณแน่ใจว่าต้องการลบอุปกรณ์ "${devices[index].name}" หรือไม่?`)) return;
  devices.splice(index, 1);
  drawDeviceTable();
  calcSummary();
}

// สรุปผล
function calcSummary() {
  if (devices.length === 0) {
    document.getElementById("summary").innerHTML = "";
    return;
  }

  let totalKWh = devices.reduce((sum, d) => sum + d.kWh, 0);
  let totalCost = devices.reduce((sum, d) => sum + d.cost, 0);
  let maxDevice = devices.reduce((a, b) => a.cost > b.cost ? a : b);
  let minDevice = devices.reduce((a, b) => a.cost < b.cost ? a : b);

  document.getElementById("summary").innerHTML = `
    🔹 รวมหน่วยไฟเดือนนี้: ${totalKWh.toFixed(2)} kWh<br>
    🔹 รวมค่าไฟเดือนนี้: ${totalCost.toFixed(2)} บาท<br>
    🔹 อุปกรณ์ใช้ไฟมากสุด: ${maxDevice.name} (${maxDevice.cost.toFixed(2)} บาท, ${maxDevice.kWh.toFixed(2)} kWh)<br>
    🔹 อุปกรณ์ใช้ไฟน้อยสุด: ${minDevice.name} (${minDevice.cost.toFixed(2)} บาท, ${minDevice.kWh.toFixed(2)} kWh)
  `;
}

// ล้างอุปกรณ์
function clearDevices() {
  devices = [];
  drawDeviceTable();
  calcSummary();
}

// บันทึกเดือนนี้
function saveMonth() {
  let month = document.getElementById("monthName").value.trim();
  let rate = parseFloat(document.getElementById("rate").value);
  if (!month || devices.length === 0) {
    alert("กรุณากรอกเดือนและเพิ่มอุปกรณ์");
    return;
  }
  let totalKWh = devices.reduce((sum, d) => sum + d.kWh, 0);
  let totalCost = devices.reduce((sum, d) => sum + d.cost, 0);

  historyData.push({ month, rate, totalKWh, totalCost });
  localStorage.setItem("historyData", JSON.stringify(historyData));

  drawHistoryTable();
  drawHistoryChart();
  clearDevices();
}

// ตารางย้อนหลัง
function drawHistoryTable() {
  let tbody = document.querySelector("#historyTable tbody");
  tbody.innerHTML = "";
  historyData.forEach((d, i) => {
    tbody.innerHTML += `
      <tr>
        <td>${d.month}</td>
        <td>${d.rate}</td>
        <td>${d.totalKWh.toFixed(2)}</td>
        <td>${d.totalCost.toFixed(2)}</td>
        <td><button onclick="alert('รวมการใช้ไฟ ${d.totalKWh.toFixed(2)} kWh, ค่าไฟ ${d.totalCost.toFixed(2)} บาท')">ดู</button></td>
        <td><button onclick="removeMonth(${i})">ลบ</button></td>
      </tr>
    `;
  });
}

// ลบเดือน
function removeMonth(index) {
  if (!confirm(`คุณแน่ใจว่าต้องการลบเดือน "${historyData[index].month}" หรือไม่?`)) return;
  historyData.splice(index, 1);
  localStorage.setItem("historyData", JSON.stringify(historyData));
  drawHistoryTable();
  drawHistoryChart();
}

// กราฟย้อนหลัง
function drawHistoryChart() {
  let ctx = document.getElementById("historyChart").getContext("2d");
  if (historyChart) historyChart.destroy();
  historyChart = new Chart(ctx, {
    type: "line",
    data: {
      labels: historyData.map(d => d.month),
      datasets: [
        {
          label: "kWh",
          data: historyData.map(d => d.totalKWh),
          borderColor: "#0078d7",
          backgroundColor: "rgba(0,120,215,0.2)",
          tension: 0.3,
          fill: true
        },
        {
          label: "ค่าไฟ (บาท)",
          data: historyData.map(d => d.totalCost),
          borderColor: "#e74c3c",
          backgroundColor: "rgba(231,76,60,0.2)",
          tension: 0.3,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        title: {
          display: true,
          text: "กราฟเปรียบเทียบค่าไฟย้อนหลัง"
        }
      },
      scales: {
        y: { beginAtZero: true }
      }
    }
  });
}

// โหลดข้อมูล
if (historyData.length > 0) {
  drawHistoryTable();
  drawHistoryChart();
}

function clearDeviceForm() {
  document.getElementById("deviceName").value = "";
  document.getElementById("power").value = "";
  document.getElementById("hours").value = "";
  document.getElementById("days").value = "";
}

function exportToCSV() {
  if (historyData.length === 0) {
    alert("ยังไม่มีข้อมูลย้อนหลัง");
    return;
  }

  // กำหนดหัวตาราง
  let csv = "เดือน,ค่าไฟต่อหน่วย (บาท),หน่วยไฟรวม (kWh),ค่าไฟรวม (บาท)\n";

  // เติมข้อมูลจาก historyData
  historyData.forEach(d => {
    csv += `${d.month},${d.rate},${d.totalKWh.toFixed(2)},${d.totalCost.toFixed(2)}\n`;
  });

  // สร้าง Blob สำหรับดาวน์โหลด
  let blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  let url = URL.createObjectURL(blob);

  // สร้างลิงก์ดาวน์โหลด
  let link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", "historyData.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
