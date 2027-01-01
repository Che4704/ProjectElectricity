
/* ======================================================
   ตัวแปรหลัก
====================================================== */
let devices = [];

// จัดรูปแบบตัวเลขให้มีเครื่องหมายคอมมา
function formatNumber(value) {
    return Number(value).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

let electricityChart = null;
let deviceName = document.getElementById("deviceName");
let watt = document.getElementById("watt");
let hour = document.getElementById("hour");
let day = document.getElementById("day");
let deviceTable = document.getElementById("deviceTable");

// ดึงข้อมูลผู้ใช้ที่เข้าสู่ระบบจาก Firebase
function getCurrentUser() {
    return auth.currentUser;
}

// ตำแหน่งจัดเก็บประวัติของสมาชิกแต่ละคน
function getMonthlyCollection() {
    const user = getCurrentUser();

    if (!user) {
        throw new Error("กรุณาเข้าสู่ระบบก่อน");
    }

    return db.collection("users")
             .doc(user.uid)
             .collection("monthlyBills");
}

// ดึงประวัติทั้งหมดของสมาชิก
async function getMonthlyData() {
    const snapshot = await getMonthlyCollection().get();

    return snapshot.docs.map(doc => doc.data())
        .sort((a, b) => a.month.localeCompare(b.month));
}


/* ======================================================
   เพิ่มอุปกรณ์
====================================================== */
function addDevice() {
    // อ่านและตรวจสอบข้อมูลก่อนคำนวณ
    let nameValue = deviceName.value.trim();
    let wattValue = watt.value.trim();
    let hourValue = hour.value.trim();
    let dayValue = day.value.trim();

    // ตรวจสอบว่ากรอกครบทุกช่อง
    if (!nameValue || !wattValue || !hourValue || !dayValue) {
        return alert("กรุณากรอกข้อมูลอุปกรณ์ให้ครบทุกช่อง");
    }

    let obj = {
        name: nameValue,
        watt: Number(wattValue),
        hour: Number(hourValue),
        day: Number(dayValue)
    };

    // ตรวจสอบว่าตัวเลขถูกต้องและมากกว่า 0
    if (
        !Number.isFinite(obj.watt) || obj.watt <= 0 ||
        !Number.isFinite(obj.hour) || obj.hour <= 0 ||
        !Number.isFinite(obj.day) || obj.day <= 0
    ) {
        return alert("กรุณากรอกตัวเลขให้ถูกต้องและมากกว่า 0");
    }

    // คำนวณการใช้ไฟฟ้า
    obj.kWh = (obj.watt * obj.hour * obj.day) / 1000;

    // แสดงค่าไฟฐานของอุปกรณ์ (ยังไม่รวมค่าบริการ Ft และ VAT)
    obj.cost = calcBaseBill(obj.kWh);

    // เพิ่มรายการเมื่อข้อมูลผ่านการตรวจสอบแล้วเท่านั้น
    devices.push(obj);
    showTable();
}


/* ======================================================
   แสดงผลอุปกรณ์ในตาราง
====================================================== */
function showTable() {
    let html = `
        <tr>
            <th>อุปกรณ์</th>
            <th>วัตต์</th>
            <th>ชม./วัน</th>
            <th>วัน</th>
            <th>kWh</th>
            <th>ค่าไฟฐาน(บาท)</th>
        </tr>
    `;

    devices.forEach(d => {
        html += `
            <tr>
                <td>${d.name}</td>
                <td>${Number(d.watt).toLocaleString("en-US")}</td>
                <td>${Number(d.hour).toLocaleString("en-US")}</td>
                <td>${Number(d.day).toLocaleString("en-US")}</td>
                <td>${formatNumber(d.kWh)}</td>
                <td>${formatNumber(d.cost)}</td>
            </tr>
        `;
    });

    deviceTable.innerHTML = html;
}



// คำนวณค่าไฟฐานตามอัตราขั้นบันไดเดิม
function calcBaseBill(kWh) {
    if (kWh <= 150) {
        return kWh * 3.2484;
    } else if (kWh <= 400) {
        return 150 * 3.2484 + (kWh - 150) * 4.2218;
    } else {
        return 150 * 3.2484 + 250 * 4.2218 + (kWh - 400) * 4.4217;
    }
}


 // เลือกอัตรา Ft ตามช่วงเวลาที่ใช้งาน ปี 2026
function getFtRate(month) {

    // ตรวจสอบรูปแบบเดือน YYYY-MM
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        throw new Error("รูปแบบเดือนไม่ถูกต้อง");
    }

    const [year, monthNumber] = month.split("-").map(Number);

    // รองรับเฉพาะปี 2026
    if (year !== 2026) {
        throw new Error("ไม่มีข้อมูลอัตรา Ft สำหรับปีนี้");
    }

    // ฤดูร้อน: มกราคม - เมษายน
    if (monthNumber >= 1 && monthNumber <= 4) {
        return 0.0972;
    }

    // ฤดูฝน: พฤษภาคม - สิงหาคม
    if (monthNumber >= 5 && monthNumber <= 8) {
        return 0.1623;
    }

    // ฤดูหนาว: กันยายน - ธันวาคม
    if (monthNumber >= 9 && monthNumber <= 12) {
        return 0.1623;
    }
}


// คำนวณค่าไฟรวม Ft และ VAT
function calcBill(kWh, month) {
    const baseBill = calcBaseBill(kWh);
    const serviceCharge = 38.22;
    const ftRate = getFtRate(month);
    const ftAmount = kWh * ftRate;

    const beforeVAT = baseBill + serviceCharge + ftAmount;
    const vat = beforeVAT * 0.07;
    const totalBill = beforeVAT + vat;

    return {
        baseBill,
        serviceCharge,
        ftRate,
        ftAmount,
        vat,
        totalBill
    };
}



/* ======================================================
   บันทึกเดือนลง Firestore
====================================================== */

async function saveMonth() {
    try {
        if (!getCurrentUser())
            return alert("กรุณาเข้าสู่ระบบก่อน");

        let month = document.getElementById("monthSelect").value;

        if (!month)
            return alert("กรุณาเลือกเดือน");

        if (devices.length === 0)
            return alert("กรุณาเพิ่มอุปกรณ์ก่อนบันทึก");

        let total = devices.reduce((a, b) => a + b.kWh, 0);
        const billDetails = calcBill(total, month);
        let bill = billDetails.totalBill;

        
let data = {
    month: month,
    kWh: total,
    baseBill: billDetails.baseBill,
    serviceCharge: billDetails.serviceCharge,
    ftRate: billDetails.ftRate,
    ftAmount: billDetails.ftAmount,
    vat: billDetails.vat,
    bill: bill,
    devices: JSON.parse(JSON.stringify(devices)),
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
};


        // บันทึกข้อมูลลง Firestore
        await getMonthlyCollection().doc(month).set(data);

        alert("บันทึกสำเร็จ!");

        // ล้างเฉพาะช่องกรอกข้อมูล
        deviceName.value = "";
        watt.value = "";
        hour.value = "";
        day.value = "";

        // คงรายการอุปกรณ์ในตารางไว้
        showTable();

        // อัปเดตกราฟ
        await drawChart();

    } catch (error) {
        console.error("Save month error:", error);
        alert("บันทึกข้อมูลไม่สำเร็จ: " + error.message);
    }
}



/* ======================================================
   โหลดข้อมูลอุปกรณ์ตามเดือนจาก Firestore
====================================================== */

/* ======================================================
   โหลดข้อมูลอุปกรณ์ตามเดือนจาก Firestore
====================================================== */

// โหลดรายการอุปกรณ์ของเดือนที่เลือก
async function loadDevicesByMonth() {
    try {
        if (!getCurrentUser()) return;

        const month = document.getElementById("monthSelect").value;

        if (!month) {
            devices = [];
            showTable();
            return;
        }

        const doc = await getMonthlyCollection().doc(month).get();

        if (doc.exists) {
            const data = doc.data();
            devices = Array.isArray(data.devices) ? data.devices : [];
        } else {
            devices = [];
        }

        showTable();

    } catch (error) {
        console.error("Load devices error:", error);
        alert("โหลดรายการอุปกรณ์ไม่สำเร็จ: " + error.message);
    }
    // ล้างช่องกรอกข้อมูลหลังเปลี่ยนเดือน
    document.getElementById("deviceName").value = "";
    document.getElementById("watt").value = "";
    document.getElementById("hour").value = "";
    document.getElementById("day").value = "";
}


// เลือกเดือนล่าสุดที่มีข้อมูลใน Firestore
async function loadLatestMonth() {
    try {
        const data = await getMonthlyData();

        if (data.length === 0) {
            devices = [];
            showTable();
            return;
        }

        // ข้อมูลเรียงจากเดือนเก่าไปใหม่
        const latestMonth = data[data.length - 1].month;

        document.getElementById("monthSelect").value = latestMonth;

        // โหลดรายการอุปกรณ์ของเดือนล่าสุด
        await loadDevicesByMonth();

    } catch (error) {
        console.error("Load latest month error:", error);
        alert("โหลดเดือนล่าสุดไม่สำเร็จ: " + error.message);
    }
}


// วาดกราฟประวัติการใช้ไฟฟ้า
async function drawChart() {
    try {
        if (!getCurrentUser()) return;

        const data = await getMonthlyData();

        const canvas = document.getElementById("myChart");
        if (!canvas) return;

        const yearSelect = document.getElementById("yearSelect");

        // หากไม่มีข้อมูล ให้ล้างกราฟ
        if (data.length === 0) {
            if (electricityChart) {
                electricityChart.destroy();
                electricityChart = null;
            }
            return;
}

        // สร้างรายการปีจากข้อมูลจริง
        const years = [...new Set(
            data.map(item => item.month.split("-")[0])
        )].sort();

        // เติมตัวเลือกปี โดยรักษาปีที่ผู้ใช้เลือกไว้
        if (yearSelect) {
            const selectedYear = yearSelect.value;

            yearSelect.innerHTML =
                '<option value="">📅 ดูทุกปี</option>';

            years.forEach(year => {
                const option = document.createElement("option");
                option.value = year;
                option.textContent = year;
                yearSelect.appendChild(option);
            });

            if (years.includes(selectedYear)) {
                yearSelect.value = selectedYear;
            }
        }

        // กรองข้อมูลตามปีที่เลือก
        const selectedYear = yearSelect ? yearSelect.value : "";

        const filteredData = selectedYear
            ? data.filter(item => item.month.startsWith(selectedYear + "-"))
            : data;

        const labels = filteredData.map(item => item.month);

        const kWhData = filteredData.map(item => Number(item.kWh));
        const billData = filteredData.map(item => Number(item.bill));

        // ล้างกราฟเดิมก่อนสร้างใหม่
        if (electricityChart) {
            electricityChart.destroy();
            electricityChart = null;
        }

        electricityChart = new Chart(canvas, {
            type: "line",
            data: {
                labels: labels,
                datasets: [
                    {
                        label: "การใช้ไฟฟ้า (kWh)",
                        data: kWhData,
                        borderColor: "#2196F3",
                        backgroundColor: "rgba(33, 150, 243, 0.15)",
                        yAxisID: "y",
                        tension: 0.3
                    },
                    {
                        label: "ค่าไฟฟ้า (บาท)",
                        data: billData,
                        borderColor: "#F44336",
                        backgroundColor: "rgba(244, 67, 54, 0.15)",
                        yAxisID: "y1",
                        tension: 0.3
                    }
                ]
            },
            options: {
                responsive: true,
                interaction: {
                    mode: "index",
                    intersect: false
                },
                scales: {
                    y: {
                        type: "linear",
                        position: "left",
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: "kWh"
                        }
                    },
                    y1: {
                        type: "linear",
                        position: "right",
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: "บาท"
                        },
                        grid: {
                            drawOnChartArea: false
                        }
                    }
                }
            }
        });

    } catch (error) {
        console.error("Draw chart error:", error);
        alert("โหลดกราฟไม่สำเร็จ: " + error.message);
    }
}




async function forecastNextYear() {
    try {
        if (!getCurrentUser()) {
            return alert("กรุณาเข้าสู่ระบบก่อน");
        }

        // 1. อ่านข้อมูลจริงจาก Firestore
        const data = await getMonthlyData();

        if (!Array.isArray(data) || data.length === 0) {
            return alert("ยังไม่มีข้อมูล");
        }

        // เลือกปีล่าสุดที่มีข้อมูลเดือนถูกต้อง
        const years = [...new Set(
            data
                .filter(d => /^\d{4}-(0[1-9]|1[0-2])$/.test(d.month))
                .map(d => Number(d.month.split("-")[0]))
        )];

        if (years.length === 0) {
            return alert("ไม่พบข้อมูลปีที่ถูกต้อง");
        }

        const baseYear = Math.max(...years);
        const nextYear = baseYear + 1;

        // เลือกเฉพาะข้อมูลของปีฐานที่มีตัวเลขถูกต้อง
        const baseYearData = data.filter(d => {
            const year = Number(d.month?.split("-")[0]);
            const month = Number(d.month?.split("-")[1]);

            return year === baseYear &&
                month >= 1 && month <= 12 &&
                Number.isFinite(Number(d.kWh)) &&
                Number.isFinite(Number(d.bill)) &&
                Number(d.kWh) >= 0 &&
                Number(d.bill) >= 0;
        });

        if (baseYearData.length === 0) {
            return alert("ไม่มีข้อมูลปีฐานที่ถูกต้อง");
        }

        // 2. เตรียมข้อมูลพื้นฐาน
        const monthNames = [
            "มกราคม", "กุมภาพันธ์", "มีนาคม",
            "เมษายน", "พฤษภาคม", "มิถุนายน",
            "กรกฎาคม", "สิงหาคม", "กันยายน",
            "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
        ];

        // จัดเก็บข้อมูลแยกตามเดือน
        const monthlyMap = new Map();

        baseYearData.forEach(d => {
            const month = Number(d.month.split("-")[1]);

            if (!monthlyMap.has(month)) {
                monthlyMap.set(month, d);
            }
        });

        const monthCount = monthlyMap.size;

        const missingMonths = monthNames.filter(
            (_, index) => !monthlyMap.has(index + 1)
        );

        // ตรวจสอบข้อมูลให้ครบ 12 เดือนก่อนวิเคราะห์
        if (monthCount !== 12) {
            return alert(
                `ไม่สามารถคาดการณ์ปีหน้าได้\n\n` +
                `ปี ${baseYear} มีข้อมูล ${monthCount} จาก 12 เดือน\n` +
                `เดือนที่ยังไม่มีข้อมูล: ${missingMonths.join(", ")}\n\n` +
                `กรุณาบันทึกข้อมูลให้ครบทั้ง 12 เดือนก่อนใช้งาน`
            );
        }

        // ใช้ข้อมูลเดือนละ 1 รายการ และเรียงตามเดือน
        const completeYearData = [...monthlyMap.values()]
            .sort((a, b) => a.month.localeCompare(b.month));

        const average = (items, field) =>
            items.reduce(
                (sum, d) => sum + Number(d[field]), 0
            ) / items.length;

        const avgKWh = average(completeYearData, "kWh");
        const avgBill = average(completeYearData, "bill");

        // จัดรูปแบบตัวเลขให้มีคอมม่าคั่นหลักพัน
        const formatNumber = value =>
            Number(value).toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

        const totalBaseKWh = completeYearData.reduce(
            (sum, d) => sum + Number(d.kWh), 0
        );

        const totalBaseBill = completeYearData.reduce(
            (sum, d) => sum + Number(d.bill), 0
        );

        // 3. วิเคราะห์ความแตกต่างของการใช้ไฟแต่ละเดือน
        const monthlyAnalysis = completeYearData.map(d => {
            const month = Number(d.month.split("-")[1]);
            const kWh = Number(d.kWh);

            const difference = kWh - avgKWh;

            const percentage = avgKWh > 0
                ? (difference / avgKWh) * 100
                : 0;

            const devicesInMonth = Array.isArray(d.devices)
                ? d.devices
                : [];

            const validDevices = devicesInMonth.filter(device =>
                Number.isFinite(Number(device.kWh)) &&
                Number(device.kWh) >= 0
            );

            const sortedDevices = [...validDevices].sort(
                (a, b) => Number(b.kWh) - Number(a.kWh)
            );

            const highestDevice = sortedDevices[0];

            return {
                name: monthNames[month - 1],
                month,
                kWh,
                bill: Number(d.bill),
                difference,
                percentage,
                devices: validDevices,
                highestDevice,
                deviceCount: validDevices.length
            };
        });

        // เรียงเดือนที่ใช้ไฟมากและน้อย
        const highestMonths = [...monthlyAnalysis]
            .sort((a, b) => b.kWh - a.kWh)
            .slice(0, 3);

        const lowestMonths = [...monthlyAnalysis]
            .sort((a, b) => a.kWh - b.kWh)
            .slice(0, 3);

        // 4. วิเคราะห์อุปกรณ์ของเดือนที่ใช้ไฟสูง
        const analyzeDevice = item => {
            if (!item.highestDevice) {
                return "ไม่มีรายละเอียดอุปกรณ์ที่ใช้วิเคราะห์";
            }

            const device = item.highestDevice;
            const deviceKWh = Number(device.kWh);

            const share = item.kWh > 0
                ? (deviceKWh / item.kWh) * 100
                : 0;

            return `
                <p>
                    <strong>อุปกรณ์ที่ใช้ไฟสูงสุด:</strong>
                    ${device.name || "ไม่ระบุชื่อ"}
                </p>
                <p>
                    ใช้ไฟ ${deviceKWh.toFixed(2)} kWh
                    (${share.toFixed(2)}% ของหน่วยไฟรวม)
                </p>
                <p>
                    กำลังไฟ ${Number(device.watt).toFixed(2)} W
                    | ${Number(device.hour).toFixed(2)} ชั่วโมง/วัน
                    | ${Number(device.day).toFixed(2)} วัน/เดือน
                </p>
            `;
        };

        const highestHTML = highestMonths.map(item => {
            const status = item.difference > 0
                ? `สูงกว่าค่าเฉลี่ย ${item.percentage.toFixed(2)}%`
                : item.difference < 0
                    ? `ต่ำกว่าค่าเฉลี่ย ${Math.abs(item.percentage).toFixed(2)}%`
                    : "เท่ากับค่าเฉลี่ย";

            return `
                <div class="forecast-card">
                    <h4>${item.name}</h4>
                    <p>⚡ ${item.kWh.toFixed(2)} kWh</p>
                    <p>📊 ${status}</p>
                    <p>💰 ${item.bill.toFixed(2)} บาท</p>
                    <hr>
                    ${analyzeDevice(item)}
                </div>
            `;
        }).join("");

        const lowestHTML = lowestMonths.map(item => {
            const status = item.percentage < 0
                ? `ต่ำกว่าค่าเฉลี่ย ${Math.abs(item.percentage).toFixed(2)}%`
                : item.percentage > 0
                    ? `สูงกว่าค่าเฉลี่ย ${item.percentage.toFixed(2)}%`
                    : "เท่ากับค่าเฉลี่ย";

            return `
                <div class="forecast-card">
                    <h4>${item.name}</h4>
                    <p>⚡ ${item.kWh.toFixed(2)} kWh</p>
                    <p>📊 ${status}</p>
                    <p>💰 ${item.bill.toFixed(2)} บาท</p>
                </div>
            `;
        }).join("");

        // 5. ตรวจสอบความสมเหตุสมผลของข้อมูลอุปกรณ์
        const inputWarnings = [];

        monthlyAnalysis.forEach(item => {
            item.devices.forEach(device => {
                const hour = Number(device.hour);
                const day = Number(device.day);

                const daysInMonth = new Date(
                    baseYear,
                    item.month,
                    0
                ).getDate();

                if (hour > 24) {
                    inputWarnings.push(
                        `${item.name}: ${device.name} กรอกชั่วโมงใช้งานเกิน 24 ชั่วโมง/วัน`
                    );
                }

                if (day > daysInMonth) {
                    inputWarnings.push(
                        `${item.name}: ${device.name} กรอกจำนวนวันเกินจำนวนวันในเดือน`
                    );
                }
            });
        });

        const warningHTML = inputWarnings.length > 0
            ? `
                <ul>
                    ${inputWarnings.map(warning =>
                        `<li>${warning}</li>`
                    ).join("")}
                </ul>
            `
            : `<p>ไม่พบข้อมูลชั่วโมงใช้งานหรือจำนวนวันที่เกินขอบเขตที่ตรวจสอบ</p>`;

        
// 6. วิเคราะห์การใช้ไฟฟ้าตามฤดูกาลและอัตรา Ft ปี 2026

function getSeason(month) {

    // ฤดูร้อน: มกราคม - เมษายน
    if ([1, 2, 3, 4].includes(month)) {
        return "summer";
    }

    // ฤดูฝน: พฤษภาคม - สิงหาคม
    if ([5, 6, 7, 8].includes(month)) {
        return "rainy";
    }

    // ฤดูหนาว: กันยายน - ธันวาคม
    return "winter";
}

const seasonGroups = [
    {
        key: "summer",
        name: "ฤดูร้อน",
        months: `มกราคม - เมษายน ${baseYear}`
    },
    {
        key: "rainy",
        name: "ฤดูฝน",
        months: `พฤษภาคม - สิงหาคม ${baseYear}`
    },
    {
        key: "winter",
        name: "ฤดูหนาว",
        months: `กันยายน - ธันวาคม ${baseYear}`
    }
];

const seasonHTML = seasonGroups.map(season => {

    const records = completeYearData.filter(d => {
        const month = Number(d.month.split("-")[1]);
        return getSeason(month) === season.key;
    });

    if (records.length === 0) {
        return `
            <div class="forecast-card">
                <h4>${season.name}</h4>
                <p>${season.months}</p>
                <p>ยังไม่มีข้อมูล</p>
            </div>
        `;
    }

    // คำนวณค่าเฉลี่ยการใช้ไฟฟ้าและค่าไฟ
    const avgSeasonKWh = average(records, "kWh");
    const avgSeasonBill = average(records, "bill");

    // ดึงอัตรา Ft จากข้อมูลแต่ละเดือน
    const ftRates = [
        ...new Set(records.map(d => getFtRate(d.month)))
    ];

    const ftRateHTML = ftRates.map(rate => `
        <p>
            ⚡ ค่า Ft: ${Number(rate).toFixed(4)} บาท/kWh
        </p>
    `).join("");

    return `
        <div class="forecast-card">

            <h4>${season.name}</h4>

            <p>${season.months}</p>

            <p>มีข้อมูล ${records.length} เดือน</p>

            <p>
                ⚡ ${formatNumber(avgSeasonKWh)} kWh/เดือน
            </p>

            <p>
                💰 ${formatNumber(avgSeasonBill)} บาท/เดือน
            </p>

            <hr>

            ${ftRateHTML}

        </div>
    `;

}).join("");


        
        // 7. วิเคราะห์และสร้างสถานการณ์จำลองปีถัดไปด้วย Q1 และ Q3

        // คำนวณ kWh เฉลี่ยต่อวันของแต่ละเดือน
        const dailyUsage = monthlyAnalysis.map(item => {
            const daysInMonth = new Date(
                baseYear,
                item.month,
                0
            ).getDate();

            return item.kWh / daysInMonth;
        });

        // คำนวณ Percentile ด้วยวิธี Linear Interpolation
        function calculatePercentile(values, percentile) {

            const sortedValues = [...values].sort((a, b) => a - b);

            const n = sortedValues.length;

            if (n === 0) {
                throw new Error("ไม่มีข้อมูลสำหรับคำนวณ Percentile");
            }

            const position = 1 + (n - 1) * percentile;

            const lowerPosition = Math.floor(position);
            const fraction = position - lowerPosition;

            const lowerValue = sortedValues[lowerPosition - 1];

            const upperValue = sortedValues[
                Math.min(lowerPosition, n - 1)
            ];

            return lowerValue + fraction * (upperValue - lowerValue);
        }

        // หาค่า Q1 และ Q3
        const q1DailyKWh = calculatePercentile(dailyUsage, 0.25);
        const q3DailyKWh = calculatePercentile(dailyUsage, 0.75);

        // จำนวนวันทั้งหมดของปีที่คาดการณ์
        const daysInNextYear =
            (Date.UTC(nextYear + 1, 0, 1) -
             Date.UTC(nextYear, 0, 1)) / 86400000;

        // สถานการณ์ที่ 1: ใช้ไฟฟ้าน้อย (Q1)
        const forecastLowTotalKWh =
            q1DailyKWh * daysInNextYear;

        // สถานการณ์ที่ 2: ใช้ไฟฟ้ามาก (Q3)
        const forecastHighTotalKWh =
            q3DailyKWh * daysInNextYear;

        // เปรียบเทียบกับยอดใช้ไฟฟ้าจริงปีฐาน
        const lowKWhChange = totalBaseKWh > 0
            ? ((forecastLowTotalKWh - totalBaseKWh) / totalBaseKWh) * 100
            : null;

        const highKWhChange = totalBaseKWh > 0
            ? ((forecastHighTotalKWh - totalBaseKWh) / totalBaseKWh) * 100
            : null;

        // จัดรูปแบบเปอร์เซ็นต์
        const formatPercentage = value => {

            if (value === null || !Number.isFinite(value)) {
                return "ไม่สามารถคำนวณได้";
            }

            const sign = value > 0 ? "+" : "";

            return `${sign}${formatNumber(value)}%`;
        };

        // ตรวจสอบอัตรา Ft และคำนวณค่าไฟรายเดือนของปีประมาณการ
        function calculateScenarioBill(dailyKWh) {

            let totalBill = 0;
            let calculatedMonths = 0;
            const missingFtMonths = [];

            for (let month = 1; month <= 12; month++) {

                const monthKey =
                    `${nextYear}-${String(month).padStart(2, "0")}`;

                const daysInMonth = new Date(
                    nextYear,
                    month,
                    0
                ).getDate();

                const monthlyKWh = dailyKWh * daysInMonth;

                // ตรวจสอบว่ามีข้อมูล Ft หรือไม่
                try {
                    const ftRate = getFtRate(monthKey);

                    if (!Number.isFinite(Number(ftRate))) {
                        missingFtMonths.push(monthKey);
                        continue;
                    }

                } catch (error) {
                    missingFtMonths.push(monthKey);
                    continue;
                }

                // คำนวณค่าไฟรายเดือน
                const billDetails = calcBill(monthlyKWh, monthKey);

                totalBill += Number(billDetails.totalBill);
                calculatedMonths++;
            }

            return {
                totalBill,
                calculatedMonths,
                missingFtMonths,
                complete: missingFtMonths.length === 0
            };
        }

        // คำนวณค่าไฟของทั้งสองสถานการณ์
        const lowScenarioBill = calculateScenarioBill(q1DailyKWh);
        const highScenarioBill = calculateScenarioBill(q3DailyKWh);

        // แสดงสถานะความพร้อมของข้อมูลค่าไฟ
       
function getScenarioBillHTML(result) {

    if (result.complete) {
        return `
            <p>
                💰 ค่าไฟประมาณการ:
                ${formatNumber(result.totalBill)} บาท/ปี
            </p>
        `;
    }

    return `
        <p>
            💰 ค่าไฟประมาณการ:
            ยังไม่มีข้อมูลอัตรา Ft ปี ${nextYear} ครบทั้งปี
        </p>
    `;
}


        const lowScenarioBillHTML =
            getScenarioBillHTML(lowScenarioBill);

        const highScenarioBillHTML =
            getScenarioBillHTML(highScenarioBill);


        // 8. แสดงผลลัพธ์
        document.getElementById("forecastBox").innerHTML = `
            <div class="forecast-box">

                <h3>🔮 วิเคราะห์และประมาณการการใช้ไฟฟ้า</h3>

                <p>
                    ใช้ข้อมูลจริงครบ 12 เดือนของปี ${baseYear}
                    เพื่อคาดการณ์ ${nextYear}
                </p>

                
                <h4>📘 ข้อมูลจริงปี ${baseYear}</h4>

                <div class="forecast-grid">

                    <div class="forecast-card">
                        <h4>ข้อมูลการใช้ไฟฟ้าจริง</h4>
                        <p>⚡ ค่าเฉลี่ย ${formatNumber(avgKWh)} kWh/เดือน</p>
                        <p>💰 ค่าไฟเฉลี่ย ${formatNumber(avgBill)} บาท/เดือน</p>
                        <p>📊 หน่วยไฟรวม ${formatNumber(totalBaseKWh)} kWh</p>
                        <p>💵 ค่าไฟรวม ${formatNumber(totalBaseBill)} บาท</p>
                    </div>

                </div>

                <hr>

                <h4>🔮 สถานการณ์จำลองการใช้ไฟฟ้าปี ${nextYear}</h4>

                <div class="forecast-grid">

                    <div class="forecast-card">

                        <h4>📉 สถานการณ์ใช้ไฟน้อย </h4>

                        <p>
                            ค่าเฉลี่ย ${formatNumber(q1DailyKWh)} kWh/วัน
                        </p>

                        <p>
                            ⚡ ปริมาณไฟฟ้าประมาณ
                            ${formatNumber(forecastLowTotalKWh)} kWh/ปี
                        </p>

                        <p>
                            📊 การเปลี่ยนแปลง:
                            <strong>${formatPercentage(lowKWhChange)}</strong>
                        </p>

                        <hr>

                        ${lowScenarioBillHTML}


                    </div>

                    <div class="forecast-card">

                        <h4>📈 สถานการณ์ใช้ไฟมาก </h4>

                        <p>
                            ค่าเฉลี่ย ${formatNumber(q3DailyKWh)} kWh/วัน
                        </p>

                        <p>
                            ⚡ ปริมาณไฟฟ้าประมาณ
                            ${formatNumber(forecastHighTotalKWh)} kWh/ปี
                        </p>

                        <p>
                            📊 การเปลี่ยนแปลง:
                            <strong>${formatPercentage(highKWhChange)}</strong>
                        </p>

                        <hr>

                        ${highScenarioBillHTML}

                    </div>

                </div>


                <hr>

                <h4>🌤️ การใช้ไฟฟ้าตามฤดูกาล</h4>

                <div class="forecast-grid">
                    ${seasonHTML}
                </div>

                <hr>

                <h4>💡 ข้อเสนอแนะ</h4>

                <ul>
                    <li>ตรวจสอบอุปกรณ์ที่มีค่า kWh สูงในเดือนที่ใช้ไฟมาก</li>
                    <li>ตรวจสอบชั่วโมงและจำนวนวันที่ใช้งาน หากพบค่าผิดปกติ</li>
                    <li>เปรียบเทียบพฤติกรรมการใช้ไฟระหว่างเดือนที่ใช้ไฟสูงและต่ำ</li>
                    <li>พิจารณาปรับลดระยะเวลาการใช้งานอุปกรณ์ที่ใช้พลังงานสูง</li>
                </ul>

            </div>
        `;

    } catch (error) {
        console.error("Forecast error:", error);
        alert("วิเคราะห์ข้อมูลไม่สำเร็จ: " + error.message);
    }
}






/* ======================================================
   Export CSV จาก Firestore
====================================================== */
async function exportCSV() {
    try {
        if (!getCurrentUser())
            return alert("กรุณาเข้าสู่ระบบก่อน");

        let data = await getMonthlyData();

        if (data.length === 0)
            return alert("ยังไม่มีข้อมูลให้ Export");

        let csv = "เดือน,kWh,ค่าไฟ(บาท)\n";

        data.forEach(d => {
            csv += `${d.month},${d.kWh.toFixed(2)},${d.bill.toFixed(2)}\n`;
        });

        // BOM ช่วยให้ Excel อ่านภาษาไทยได้ดีขึ้น
        let blob = new Blob(["\uFEFF" + csv], {
            type: "text/csv;charset=utf-8;"
        });

        let url = URL.createObjectURL(blob);

        let a = document.createElement("a");
        a.href = url;
        a.download = "electricity_report.csv";
        a.click();

        URL.revokeObjectURL(url);

    } catch (error) {
        console.error("Export CSV error:", error);
        alert("Export CSV ไม่สำเร็จ: " + error.message);
    }
}


/* ======================================================
   ล้างข้อมูลย้อนหลังจาก Firestore
====================================================== */

async function clearHistory() {
    try {
        if (!getCurrentUser()) {
            return alert("กรุณาเข้าสู่ระบบก่อน");
        }

        // ตรวจสอบว่ามีประวัติใน Firestore หรือไม่
        let snapshot = await getMonthlyCollection().get();

        if (snapshot.empty) {
            alert("ไม่มีข้อมูลย้อนหลังให้ลบ");
            return;
        }

        if (!confirm("คุณต้องการลบข้อมูลย้อนหลังทั้งหมดใช่หรือไม่?")) {
            return;
        }

        // ลบเฉพาะประวัติของสมาชิกที่เข้าสู่ระบบ
        await Promise.all(
            snapshot.docs.map(doc => doc.ref.delete())
        );

        // ล้างกราฟ
        if (electricityChart) {
            electricityChart.destroy();
            electricityChart = null;
        }

        // ล้างรายการอุปกรณ์บนหน้าจอ
        devices = [];
        showTable();

        // ล้างกล่องคาดการณ์
        document.getElementById("forecastBox").innerHTML = "";

        alert("ล้างข้อมูลเรียบร้อยแล้ว");

    } catch (error) {
        console.error("Clear history error:", error);
        alert("ล้างข้อมูลไม่สำเร็จ: " + error.message);
    }
}



/* ======================================================
   expose ให้ HTML เรียกได้
====================================================== */
window.addDevice = addDevice;
window.saveMonth = saveMonth;
window.exportCSV = exportCSV;
window.clearHistory = clearHistory;
window.loadDevicesByMonth = loadDevicesByMonth;
window.drawChart = drawChart;
window.forecastNextYear = forecastNextYear;
