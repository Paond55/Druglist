import React, { useState, useEffect } from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import Papa from "papaparse";
import "./App.css";

export default function App() {
  const [drugs, setDrugs] = useState([]);
  const [chartData, setChartData] = useState([]); // สำหรับกราฟวงกลม ED/NED
  const [categoryBarData, setCategoryBarData] = useState([]); // สำหรับกราฟแท่ง Category
  const [stats, setStats] = useState({ total: 0, ed: 0, ned: 0, edPercent: 0 });

  const [outOfStock, setOutOfStock] = useState([]);
  const [marginIssues, setMarginIssues] = useState([]);
  const [codeIssues, setCodeIssues] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [loading, setLoading] = useState(true);

  // 🌿 สีกราฟเป็นโทนพาสเทล (Mint Green vs Soft Rose) สำหรับ ED/NED
  const COLORS = {
    "บัญชียาหลัก (ED)": "#34d399",
    "ยานอกบัญชี (NED)": "#fb7185",
  };

  const edList = [
    "B",
    "S",
    "EX",
    "R1",
    "R2",
    "A",
    "C",
    "D",
    "ก",
    "ข",
    "ค",
    "ง",
    "จ1",
    "จ2",
  ];

  useEffect(() => {
    const csvUrl =
      "https://docs.google.com/spreadsheets/d/e/2PACX-1vSDmhpxVgd_LOu5tQaEChZGkJcxxmRpNNnKrgo7EM--cW4S5AnJcnb2R3KNlq_NCM9PqzgQnVDl9A5D/pub?output=csv";
    const fetchData = async () => {
      try {
        const response = await fetch(csvUrl);
        const csvText = await response.text();
        Papa.parse(csvText, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (h) => h.trim(),
          complete: (results) => {
            if (results.data && results.data.length > 0) {
              setDrugs(results.data);
              processAnalytics(results.data);
            }
            setLoading(false);
          },
        });
      } catch (err) {
        console.error(err);
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const processAnalytics = (data) => {
    let edCount = 0;
    let nedCount = 0;
    const catCounts = {};
    const oos = [];
    const margins = [];
    const codes = [];

    data.forEach((item) => {
      // 1. นับ ED / NED สำหรับ KPI และกราฟวงกลม
      const edClass = (item["บัญชี"] || "").toString().trim().toUpperCase();
      if (edList.includes(edClass)) edCount++;
      else if (edClass && edClass !== "NED") nedCount++;
      else if (edClass === "NED" || edClass === "") nedCount++;

      // 2. นับหมวดหมู่ยา (Category) สำหรับกราฟแท่ง
      const category = (item["Category"] || "ไม่ระบุ").trim();
      if (category) catCounts[category] = (catCounts[category] || 0) + 1;

      // 3. ตรวจสอบปัญหาต่างๆ
      const stock = parseFloat(item["คงเหลือ"]);
      if (stock <= 0 && item["ชื่อเวชภัณฑ์"]) oos.push(item["ชื่อเวชภัณฑ์"]);

      const cost = parseFloat(item["ราคาทุน"]);
      const priceOpd = parseFloat(item["ราคา (OPD)"]);
      if (cost > 0 && cost >= priceOpd) {
        margins.push({ name: item["ชื่อเวชภัณฑ์"], cost, price: priceOpd });
      }

      const tmt = (item["รหัสมาตรฐาน"] || "").trim();
      if (!tmt) {
        codes.push({ name: item["ชื่อเวชภัณฑ์"], status: "ไม่มีรหัส" });
      } else if (tmt.length !== 24) {
        codes.push({
          name: item["ชื่อเวชภัณฑ์"],
          status: `รหัส ${tmt.length} หลัก`,
        });
      }
    });

    // อัปเดต KPI และกราฟวงกลม ED/NED
    const total = edCount + nedCount;
    if (total > 0) {
      setStats({
        total: data.length,
        ed: edCount,
        ned: nedCount,
        edPercent: Number(((edCount / total) * 100).toFixed(1)),
      });
      setChartData([
        { name: "บัญชียาหลัก (ED)", value: edCount },
        { name: "ยานอกบัญชี (NED)", value: nedCount },
      ]);
    }

    // จัดการข้อมูลหมวดหมู่ยา (Category) ให้กราฟแท่ง (Top 8 อันดับ)
    const sortedCategories = Object.keys(catCounts)
      .map((key) => ({ name: key, count: catCounts[key] }))
      .sort((a, b) => b.count - a.count);

    const barData = sortedCategories.slice(0, 8).map((item) => ({
      name:
        item.name.length > 18 ? item.name.substring(0, 18) + "..." : item.name,
      count: item.count,
    }));
    setCategoryBarData(barData);

    setOutOfStock(oos);
    setMarginIssues(margins);
    setCodeIssues(codes);
  };

  const filteredDrugs = drugs.filter((d) => {
    const search = searchTerm.toLowerCase();
    const matchText =
      (d["ชื่อเวชภัณฑ์"] || "").toLowerCase().includes(search) ||
      (d["Generic name"] || "").toLowerCase().includes(search);
    const isED = edList.includes(
      (d["บัญชี"] || "").toString().trim().toUpperCase(),
    );

    if (filterType === "ED") return matchText && isED;
    if (filterType === "NED") return matchText && !isED;
    return matchText;
  });

  const scrollToSection = (id) => {
    const element = document.getElementById(id);
    if (element) {
      const y = element.getBoundingClientRect().top + window.scrollY - 90;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  if (loading)
    return (
      <div
        style={{
          textAlign: "center",
          marginTop: "40vh",
          fontSize: "1.2rem",
          color: "#64748b",
        }}
      >
        กำลังโหลดระบบฐานข้อมูลยา... ⏳
      </div>
    );

  const totalIssues = marginIssues.length + codeIssues.length;

  return (
    <>
      <nav className="top-navbar">
        <div className="nav-brand">
          <div className="nav-brand-icon">🏥</div>
          Druglist
        </div>
        <div className="nav-menu">
          <button
            className="nav-link"
            onClick={() => scrollToSection("overview")}
          >
            ภาพรวม
          </button>
          <button
            className="nav-link"
            onClick={() => scrollToSection("issues")}
          >
            จัดการปัญหา {totalIssues > 0 && `(${totalIssues})`}
          </button>
          <button
            className="nav-link"
            onClick={() => scrollToSection("database")}
          >
            ฐานข้อมูลยา
          </button>
        </div>
      </nav>

      <main className="main-content">
        {outOfStock.length > 0 && (
          <div className="alert-banner">
            <div className="alert-title">ประกาศแจ้งเตือนยาขาดชั่วคราว :</div>
            <div className="alert-marquee">
              {outOfStock.map((drug, idx) => (
                <span key={idx} style={{ marginRight: "40px" }}>
                  • {drug}
                </span>
              ))}
            </div>
          </div>
        )}

        <section id="overview">
          <div className="kpi-grid" style={{ marginBottom: "24px" }}>
            <div className="kpi-card">
              <h3 className="kpi-title">รายการยาทั้งหมด</h3>
              <p className="kpi-value">{stats.total}</p>
            </div>
            <div className="kpi-card">
              <h3 className="kpi-title">บัญชียาหลัก (ED)</h3>
              <p className="kpi-value ed">{stats.edPercent}%</p>
            </div>
            <div className="kpi-card">
              <h3 className="kpi-title">ยานอกบัญชี (NED)</h3>
              <p className="kpi-value ned">{stats.ned}</p>
            </div>
            <div className="kpi-card">
              <h3 className="kpi-title">จุดที่ต้องแก้ไข</h3>
              <p className="kpi-value" style={{ color: "#f59e0b" }}>
                {totalIssues}
              </p>
            </div>
          </div>

          <div className="section-grid">
            {/* 🌟 กราฟวงกลม: กลับมาเป็น ED vs NED ตามที่คุณต้องการ */}
            <div className="card span-4">
              <h3 className="card-title">สัดส่วนบัญชียา (ED vs NED)</h3>
              <div
                style={{
                  height: "320px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart margin={{ top: 0, right: 0, bottom: 30, left: 0 }}>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={105}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[entry.name]} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "none",
                        boxShadow: "0 4px 15px rgba(0,0,0,0.05)",
                      }}
                    />
                    <Legend verticalAlign="bottom" iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 🌟 กราฟแท่ง: แสดง 8 หมวดหมู่ยา (Category) */}
            <div className="card span-8">
              <h3 className="card-title">
                หมวดหมู่ยาที่มีจำนวนรายการมากที่สุด (Top 8)
              </h3>
              <div style={{ height: "320px" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryBarData}
                    layout="vertical"
                    margin={{ top: 10, right: 30, left: 20, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="#e2e8f0"
                    />
                    <XAxis type="number" stroke="#94a3b8" />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={140}
                      stroke="#475569"
                      style={{ fontSize: "13px", fontWeight: 500 }}
                    />
                    <RechartsTooltip
                      cursor={{ fill: "#f8fafc" }}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "none",
                        boxShadow: "0 4px 15px rgba(0,0,0,0.05)",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="จำนวน (รายการ)"
                      fill="#38bdf8"
                      radius={[0, 6, 6, 0]}
                      barSize={24}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>

        <section id="issues" className="section-grid">
          <div className="card span-6">
            <h3 className="card-title">ตรวจสอบราคา (ทุน ≥ ขาย OPD)</h3>
            <div className="issue-list">
              {marginIssues.length > 0 ? (
                marginIssues.map((item, idx) => (
                  <div key={idx} className="issue-item">
                    <div>
                      <span className="issue-name">{item.name}</span>
                      <span className="issue-sub">
                        ราคาขายต่ำกว่าหรือเท่ากับต้นทุน
                      </span>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span className="text-warning">ตรวจสอบราคาด่วน</span>
                      <span className="issue-sub">
                        ทุน {item.cost}฿ ➡️ ขาย {item.price}฿
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    padding: "20px",
                    textAlign: "center",
                    color: "#10b981",
                    fontWeight: 500,
                  }}
                >
                  ✅ ราคาขายเหมาะสมทุกรายการ
                </div>
              )}
            </div>
          </div>

          <div className="card span-6">
            <h3 className="card-title">ตรวจสอบรหัสมาตรฐาน TMT</h3>
            <div className="issue-list">
              {codeIssues.length > 0 ? (
                codeIssues.map((item, idx) => (
                  <div key={idx} className="issue-item">
                    <div>
                      <span className="issue-name">{item.name}</span>
                      <span className="issue-sub">
                        รหัสมาตรฐานต้องมี 24 หลัก
                      </span>
                    </div>
                    <span className="text-danger">❌ {item.status}</span>
                  </div>
                ))
              ) : (
                <div
                  style={{
                    padding: "20px",
                    textAlign: "center",
                    color: "#10b981",
                    fontWeight: 500,
                  }}
                >
                  ✅ รหัส TMT ถูกต้องทุกรายการ
                </div>
              )}
            </div>
          </div>
        </section>

        <section id="database" className="card span-12">
          <h3 className="card-title">บัญชียาโรงพยาบาล</h3>

          <div className="filter-bar">
            <div className="filter-group">
              <button
                className={`filter-btn ${filterType === "ALL" ? "active" : ""}`}
                onClick={() => setFilterType("ALL")}
              >
                ทั้งหมด
              </button>
              <button
                className={`filter-btn ${filterType === "ED" ? "active" : ""}`}
                onClick={() => setFilterType("ED")}
              >
                ยาหลัก (ED)
              </button>
              <button
                className={`filter-btn ${filterType === "NED" ? "active" : ""}`}
                onClick={() => setFilterType("NED")}
              >
                ยานอกบัญชี (NED)
              </button>
            </div>
            <input
              type="text"
              className="search-input"
              placeholder="🔍 ค้นหาชื่อเวชภัณฑ์ หรือ Generic..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="table-wrapper">
            <table className="pro-table">
              <thead>
                <tr>
                  <th style={{ width: "12%" }}>รหัสเวชภัณฑ์</th>
                  <th style={{ width: "43%" }}>ชื่อเวชภัณฑ์ (Trade Name)</th>
                  <th style={{ width: "35%" }}>Generic Name</th>
                  <th style={{ width: "10%", textAlign: "center" }}>บัญชี</th>
                </tr>
              </thead>
              <tbody>
                {filteredDrugs.slice(0, 80).map((drug, index) => {
                  const isED = edList.includes(
                    (drug["บัญชี"] || "").toString().trim().toUpperCase(),
                  );
                  return (
                    <tr key={index}>
                      <td style={{ color: "#64748b", fontSize: "0.9rem" }}>
                        {drug["รหัสเวชภัณฑ์"] || "-"}
                      </td>
                      <td style={{ fontWeight: "500", color: "#0f172a" }}>
                        {drug["ชื่อเวชภัณฑ์"] || "-"}
                      </td>
                      <td style={{ color: "#64748b", fontSize: "0.9rem" }}>
                        {drug["Generic name"] || "-"}
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <span className={`badge ${isED ? "ed" : "ned"}`}>
                          {drug["บัญชี"] || "NED"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredDrugs.length > 80 && (
              <div
                style={{
                  textAlign: "center",
                  padding: "16px",
                  color: "#64748b",
                  fontSize: "0.9rem",
                  backgroundColor: "#f8fafc",
                }}
              >
                แสดง 80 รายการแรกจาก {filteredDrugs.length} รายการ
                (โปรดใช้ช่องค้นหาด้านบน)
              </div>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
