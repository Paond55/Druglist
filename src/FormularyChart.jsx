import React, { useState, useEffect } from "react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import Papa from "papaparse";

export default function FormularyChart() {
  const [chartData, setChartData] = useState([]);
  const [edPercentage, setEdPercentage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const COLORS = {
    "บัญชียาหลัก (ED)": "#4CAF50",
    "ยานอกบัญชี (NED)": "#F44336",
  };

  useEffect(() => {
    const csvUrl =
      "https://docs.google.com/spreadsheets/d/e/2PACX-1vTW6SI2m4KRT1Pl4H790IkH9SFxZNr50W8c84-bSljZp1-24pFClYIlECZO0BXa7KyoRf3QGWs6CV0d/pub?gid=0&single=true&output=csv";

    const fetchData = async () => {
      try {
        const response = await fetch(csvUrl);
        if (!response.ok) {
          throw new Error("ไม่สามารถเชื่อมต่อกับ Google Sheets ได้");
        }

        const csvText = await response.text();

        // เช็คว่า Google ส่งหน้าเว็บ HTML หรือหน้า Login กลับมาแทน CSV หรือไม่
        if (
          csvText.toLowerCase().includes("<!doctype html>") ||
          csvText.toLowerCase().includes("<html")
        ) {
          setError(
            "เกิดข้อผิดพลาด: ลิงก์นี้อาจจะถูกตั้งค่าเป็นส่วนตัว หรือยังไม่ได้ Publish เป็น CSV ครับ (ระบบส่งหน้าเว็บกลับมาแทน)",
          );
          setLoading(false);
          return;
        }

        Papa.parse(csvText, {
          header: true,
          skipEmptyLines: true,
          // ฟังก์ชันนี้ช่วยตัดช่องว่างหน้า-หลังชื่อคอลัมน์ออกทั้งหมด ป้องกันปัญหาพิมพ์เว้นวรรคเกิน
          transformHeader: (header) => header.trim(),
          complete: (results) => {
            if (results.data && results.data.length > 0) {
              processData(results.data);
            } else {
              setError("ดึงไฟล์มาได้ แต่ไม่พบข้อมูลใดๆ ในไฟล์เลยครับ");
            }
            setLoading(false);
          },
        });
      } catch (err) {
        setError("เกิดข้อผิดพลาดในการดึงข้อมูล: " + err.message);
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const processData = (data) => {
    // ตรวจสอบว่ามีคอลัมน์ 'บัญชี' อยู่จริงๆ หรือไม่
    const firstRowKeys = Object.keys(data[0]);
    if (!firstRowKeys.includes("บัญชี")) {
      setError(
        `หาคอลัมน์ 'บัญชี' ไม่เจอครับ! คอลัมน์ที่มีในไฟล์ตอนนี้คือ: ${firstRowKeys.join(", ")}`,
      );
      return;
    }

    let edCount = 0;
    let nedCount = 0;

    data.forEach((item) => {
      if (!item["บัญชี"]) return; // ถ้าช่องนั้นว่างให้ข้ามไป
      const edClass = item["บัญชี"].toString().trim().toUpperCase();

      if (["A", "B", "C", "D", "ก", "ข", "ค", "ง"].includes(edClass)) {
        edCount++;
      } else {
        nedCount++;
      }
    });

    const total = edCount + nedCount;
    if (total > 0) {
      const percent = ((edCount / total) * 100).toFixed(1);
      setEdPercentage(Number(percent));

      setChartData([
        { name: "บัญชียาหลัก (ED)", value: edCount },
        { name: "ยานอกบัญชี (NED)", value: nedCount },
      ]);
    } else {
      setError(
        "มีคอลัมน์ 'บัญชี' แต่ไม่มีข้อมูล A,B,C,D หรือ ก,ข,ค,ง อยู่ข้างในเลยครับ",
      );
    }
  };

  const isTargetMet = edPercentage >= 90;

  if (loading)
    return (
      <div style={{ textAlign: "center", padding: "50px", fontSize: "18px" }}>
        กำลังโหลดข้อมูลจาก Google Sheets... ⏳
      </div>
    );
  if (error)
    return (
      <div
        style={{
          maxWidth: "600px",
          margin: "20px auto",
          padding: "20px",
          backgroundColor: "#FEE2E2",
          border: "1px solid #EF4444",
          borderRadius: "12px",
          color: "#B91C1C",
        }}
      >
        <h3 style={{ margin: "0 0 10px 0" }}>🚨 พบปัญหาการแสดงผลข้อมูล</h3>
        <p style={{ margin: 0, lineHeight: "1.5" }}>{error}</p>
      </div>
    );

  return (
    <div
      style={{
        maxWidth: "600px",
        margin: "0 auto",
        padding: "24px",
        backgroundColor: "#ffffff",
        borderRadius: "16px",
        boxShadow: "0 10px 25px rgba(0,0,0,0.05)",
      }}
    >
      <h2
        style={{ textAlign: "center", color: "#1f2937", marginBottom: "20px" }}
      >
        สัดส่วนบัญชียาโรงพยาบาล
      </h2>

      <div
        style={{
          textAlign: "center",
          marginBottom: "20px",
          padding: "16px",
          borderRadius: "12px",
          backgroundColor: isTargetMet ? "#E8F5E9" : "#FFEBEE",
          border: `1px solid ${isTargetMet ? "#A5D6A7" : "#EF9A9A"}`,
        }}
      >
        <h3
          style={{
            margin: "0 0 8px 0",
            color: isTargetMet ? "#2E7D32" : "#C62828",
            fontSize: "24px",
          }}
        >
          ED Ratio: {edPercentage}%
        </h3>
        <p
          style={{
            margin: 0,
            fontWeight: "500",
            color: isTargetMet ? "#388E3C" : "#D32F2F",
          }}
        >
          {isTargetMet
            ? "✅ ผ่านเกณฑ์ตัวชี้วัด (เป้าหมาย ≥ 90%)"
            : "⚠️ ยังไม่ผ่านเกณฑ์ตัวชี้วัด (เป้าหมาย ≥ 90%)"}
        </p>
      </div>

      <div style={{ height: "350px" }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={90}
              outerRadius={130}
              paddingAngle={4}
              dataKey="value"
              stroke="none"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[entry.name]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => [`${value} รายการ`, "จำนวน"]}
              contentStyle={{
                borderRadius: "8px",
                border: "none",
                boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
              }}
            />
            <Legend verticalAlign="bottom" height={36} iconType="circle" />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
