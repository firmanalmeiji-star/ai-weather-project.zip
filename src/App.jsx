import { useState, useEffect, useCallback, useRef } from "react";
import { LineChart, XAxis, YAxis, CartesianGrid, Tooltip, Line, ResponsiveContainer } from "recharts";

/* ══════════════════════════════════════════════
   IN-MEMORY DATABASE (defaults)
   ══════════════════════════════════════════════ */
const initialContext = `Kami adalah perusahaan pertambangan batubara yang beroperasi di Kalimantan Timur/Selatan dengan 7 site operasional: LMO, BMO1, BMO2, BMO3, GMO, PMO, dan SMO. Metode penambangan menggunakan open pit coal mine.

=== PARAMETER CUACA ===
Data hujan harian dicatat per site dan pit: Duration (jam), Frequency (kali kejadian hujan), Rainfall (mm). Nilai "-" berarti tidak ada hujan.

=== ATURAN OPERASIONAL TERKAIT CUACA ===
1. Curah hujan >20mm/hari: Operasional hauling DIHENTIKAN, semua unit HD di-parking di area aman.
2. Curah hujan >50mm/hari: STOP TOTAL semua aktivitas tambang, evakuasi personil dari pit area.
3. Durasi hujan >6 jam berturut-turut: Evaluasi drainage pit, aktifkan semua pompa dewatering cadangan.
4. Durasi hujan >3 jam: Kurangi kecepatan hauling 50%, periksa jalan tambang untuk genangan/longsor.
5. Frekuensi hujan >3 kali/hari: Tingkatkan monitoring water level gauge setiap 30 menit.
6. Curah hujan <5mm: Operasional normal, tetap monitor kondisi jalan.

=== PRODUKSI ===
Target produksi harian: 50.000 ton batubara. Setiap jam downtime hauling = kehilangan ~2.000 ton produksi. Batubara digali dengan excavator hidrolik dan dimuat ke dump truck, diangkut melalui hauling road ke coal processing plant.

=== DEWATERING & DRAINAGE ===
- Setiap pit harus memiliki minimal 2 sump aktif dengan pompa dewatering beroperasi 24 jam.
- Kapasitas pompa harus mampu menangani debit air hujan + groundwater seepage.
- Monitoring water level pit setiap jam saat musim hujan.
- Settling pond harus diperiksa kapasitasnya sebelum musim hujan.

=== KESELAMATAN (K3) ===
Mengacu pada SMKP Minerba (Sistem Manajemen Keselamatan Pertambangan Mineral dan Batubara):
1. DILARANG bekerja di ketinggian atau area terbuka saat hujan lebat.
2. DILARANG menggunakan peralatan listrik di area basah/genangan.
3. Semua operator HD wajib menurunkan kecepatan 50% saat hujan, lampu hazard WAJIB dinyalakan.
4. Inspeksi jalan tambang (hauling road) setelah hujan >10mm untuk deteksi crack/subsidence.
5. Periksa stabilitas lereng pit (slope stability) setelah hujan deras, waspadai potensi longsor.
6. Pantau air asam tambang (AAT) - kontak air hujan dengan batuan sulfida membentuk AAT.

=== REFERENSI INDUSTRI ===
PT Berau Coal menerapkan BeGeMS (Berau Coal Green Mining System) dan CSMS (Contractor Safety Management System). Sertifikasi OHSAS 18001 untuk K3. Area konsesi 108.000 hektar di Kabupaten Berau, Kalimantan Timur. Tiga area tambang utama: Lati, Binungan, Sambarata.`;

const DB_KEYS = {
  users: "aiw:users",
  roles: "aiw:roles",
  locations: "aiw:locations",
  docs: "aiw:docs",
  context: "aiw:context",
  datasetLibs: "aiw:dataset-libs",
  uploadHistory: "aiw:upload-history",
  forecastData: "aiw:forecast-data",
};

const initialRoles = [
  { id: "r1", name: "Admin", description: "Full akses ke semua halaman", isDefault: true, permissions: ["dashboard","forecast-map","forecast-table","upload-setting","upload-data","upload-history","monitor-akurasi","monitor-distribusi","location","llm-context","llm-docs","user-mgmt-user","user-mgmt-role","settings-profile","settings-system"] },
  { id: "r2", name: "Data Operator", description: "Upload dataset dan kelola data", isDefault: false, permissions: ["dashboard","forecast-map","forecast-table","upload-setting","upload-data","upload-history"] },
  { id: "r3", name: "Operations Manager", description: "Lihat forecast dan rekomendasi AI", isDefault: false, permissions: ["dashboard","forecast-map","forecast-table","monitor-akurasi","monitor-distribusi"] },
  { id: "r4", name: "Viewer", description: "Read-only akses forecast", isDefault: false, permissions: ["dashboard","forecast-map","forecast-table"] },
];
const initialUsers = [
  { id: "u1", name: "Budi Santoso", email: "budi@mining.co.id", password: "1234", company: "PT Mining Indonesia", roleId: "r1", status: "active" },
  { id: "u2", name: "Siti Rahayu", email: "siti@mining.co.id", password: "1234", company: "PT Mining Indonesia", roleId: "r2", status: "active" },
  { id: "u3", name: "Andi Wijaya", email: "andi@energy.id", password: "1234", company: "PT Energi Nusantara", roleId: "r4", status: "active" },
  { id: "u4", name: "Dewi Lestari", email: "dewi@agritech.com", password: "1234", company: "PT Agri Teknologi", roleId: "r3", status: "active" },
  { id: "u5", name: "Rudi Hermawan", email: "rudi@logistik.id", password: "1234", company: "PT Logistik Mandiri", roleId: "r4", status: "inactive" },
];
const initialLocations = [
  { id: "l1", name: "LMO", type: "main", parentId: null, lat: 2.203, lng: 117.485, active: true },
  { id: "l2", name: "PIT OS", type: "sub", parentId: "l1", lat: 2.203, lng: 117.485, active: true },
  { id: "l3", name: "BMO1", type: "main", parentId: null, lat: 2.035, lng: 117.380, active: true },
  { id: "l4", name: "PIT K12", type: "sub", parentId: "l3", lat: 2.035, lng: 117.380, active: true },
  { id: "l5", name: "BMO2", type: "main", parentId: null, lat: 2.055, lng: 117.410, active: true },
  { id: "l6", name: "PIT E", type: "sub", parentId: "l5", lat: 2.055, lng: 117.410, active: true },
  { id: "l7", name: "BMO3", type: "main", parentId: null, lat: 1.985, lng: 117.395, active: true },
  { id: "l8", name: "PIT S2", type: "sub", parentId: "l7", lat: 1.985, lng: 117.395, active: true },
  { id: "l9", name: "GMO", type: "main", parentId: null, lat: 2.145, lng: 117.570, active: true },
  { id: "l10", name: "PIT L", type: "sub", parentId: "l9", lat: 2.145, lng: 117.570, active: true },
  { id: "l11", name: "PMO", type: "main", parentId: null, lat: 2.065, lng: 117.450, active: true },
  { id: "l12", name: "PIT H", type: "sub", parentId: "l11", lat: 2.065, lng: 117.450, active: true },
  { id: "l13", name: "SMO", type: "main", parentId: null, lat: 2.135, lng: 117.330, active: true },
  { id: "l14", name: "PIT C2", type: "sub", parentId: "l13", lat: 2.135, lng: 117.330, active: true },
];
const initialDocs = [
  { id: "d1", name: "SOP_Operasional_Hujan_2026.pdf", ext: "pdf", size: "2.4 MB", date: "02 Mei 2026", status: "ready" },
  { id: "d2", name: "Panduan_Manajemen_Risiko_Cuaca.docx", ext: "docx", size: "1.8 MB", date: "28 Apr 2026", status: "ready" },
  { id: "d3", name: "Data_Historis_Produksi.xlsx", ext: "xls", size: "5.1 MB", date: "08 Mei 2026", status: "processing" },
];

const VALUE_TYPES = ["String","Text","Integer","Decimal","Datetime"];
const initialDatasetLibs = [
  { id:"dl1", name:"Data Hujan Harian", columns:[
    {id:"c1",name:"Site",valueType:"String",mandatory:true,usedByModel:false},
    {id:"c2",name:"Pit",valueType:"String",mandatory:true,usedByModel:false},
    {id:"c3",name:"Date",valueType:"Datetime",mandatory:true,usedByModel:true},
    {id:"c4",name:"Duration",valueType:"Decimal",mandatory:false,usedByModel:true},
    {id:"c5",name:"Frequency",valueType:"Decimal",mandatory:false,usedByModel:true},
    {id:"c6",name:"Rainfall",valueType:"Decimal",mandatory:false,usedByModel:true},
  ], schedule:"Bulanan", maxUploadDate:5, type:"dataset", horizon:null, active:true, uploadCount:6 },
  { id:"dl2", name:"Data Produksi Tambang", columns:[
    {id:"c7",name:"Date",valueType:"Datetime",mandatory:true,usedByModel:false},
    {id:"c8",name:"Site",valueType:"String",mandatory:true,usedByModel:false},
    {id:"c9",name:"Pit",valueType:"String",mandatory:true,usedByModel:false},
    {id:"c10",name:"Tonase",valueType:"Decimal",mandatory:true,usedByModel:false},
    {id:"c11",name:"Status_Operasi",valueType:"String",mandatory:true,usedByModel:false},
  ], schedule:"Weekly", maxUploadDate:3, type:"dataset", horizon:null, active:true, uploadCount:1 },
  { id:"dl3", name:"Prediksi BMKG", columns:[
    {id:"c12",name:"Site",valueType:"String",mandatory:true,usedByModel:false},
    {id:"c13",name:"Date",valueType:"Datetime",mandatory:true,usedByModel:false},
    {id:"c14",name:"Rainfall_Prediksi",valueType:"Decimal",mandatory:true,usedByModel:false},
    {id:"c15",name:"Duration_Prediksi",valueType:"Decimal",mandatory:false,usedByModel:false},
  ], schedule:"Bulanan", maxUploadDate:10, type:"prediksi", horizon:"Monthly", active:true, uploadCount:2 },
];
const initialUploadHistory = [
  { id:"uh1", fileName:"LMO_Upload_Jan-Dec_2025.xlsx", datasetId:"dl1", datasetName:"Data Hujan Harian", type:"dataset", uploadDate:"02 Jan 2026", uploadBy:"Siti Rahayu", status:"processed", rows:365 },
  { id:"uh2", fileName:"BMO1_Upload_Jan-Dec_2025.xlsx", datasetId:"dl1", datasetName:"Data Hujan Harian", type:"dataset", uploadDate:"02 Jan 2026", uploadBy:"Siti Rahayu", status:"processed", rows:365 },
  { id:"uh3", fileName:"SMO_Upload_Jan-Dec_2025.xlsx", datasetId:"dl1", datasetName:"Data Hujan Harian", type:"dataset", uploadDate:"03 Jan 2026", uploadBy:"Siti Rahayu", status:"processed", rows:365 },
  { id:"uh4", fileName:"BMO2_Upload_Jan-Apr_2026.xlsx", datasetId:"dl1", datasetName:"Data Hujan Harian", type:"dataset", uploadDate:"05 Mei 2026", uploadBy:"Budi Santoso", status:"processed", rows:120 },
  { id:"uh5", fileName:"GMO_Data_harian_Jan-Apr_2026.xlsx", datasetId:"dl1", datasetName:"Data Hujan Harian", type:"dataset", uploadDate:"05 Mei 2026", uploadBy:"Budi Santoso", status:"processed", rows:120 },
  { id:"uh6", fileName:"PMO_Data_harian_Jan-Apr_2026.xlsx", datasetId:"dl1", datasetName:"Data Hujan Harian", type:"dataset", uploadDate:"06 Mei 2026", uploadBy:"Siti Rahayu", status:"processing", rows:0 },
  { id:"uh7", fileName:"Produksi_Apr_2026.csv", datasetId:"dl2", datasetName:"Data Produksi Tambang", type:"dataset", uploadDate:"03 Apr 2026", uploadBy:"Andi Wijaya", status:"processed", rows:30 },
  { id:"uh8", fileName:"BMKG_Prediksi_2026.csv", datasetId:"dl3", datasetName:"Prediksi BMKG", type:"prediksi", uploadDate:"10 Jan 2026", uploadBy:"Budi Santoso", status:"processed", rows:84 },
  { id:"uh9", fileName:"BMKG_Prediksi_Q2_2026.csv", datasetId:"dl3", datasetName:"Prediksi BMKG", type:"prediksi", uploadDate:"01 Apr 2026", uploadBy:"Budi Santoso", status:"processed", rows:91 },
];

const MENU_TREE = [
  { id: "dashboard", label: "Dashboard", children: [] },
  { id: "forecast", label: "Weather Forecast", children: [{ id: "forecast-map", label: "Map View" }, { id: "forecast-table", label: "Table View" }] },
  { id: "upload", label: "Upload Dataset", children: [{ id: "upload-setting", label: "Setting Dataset" }, { id: "upload-data", label: "Upload Data" }, { id: "upload-history", label: "Upload History" }] },
  { id: "monitor", label: "Monitoring", children: [{ id: "monitor-akurasi", label: "Monitor Akurasi" }, { id: "monitor-distribusi", label: "Distribusi Mingguan" }] },
  { id: "location", label: "Location Area", children: [] },
  { id: "llm", label: "LLM Knowledge", children: [{ id: "llm-context", label: "Context Setting" }, { id: "llm-docs", label: "Document Management" }] },
  { id: "user-mgmt", label: "User Management", children: [{ id: "user-mgmt-user", label: "User" }, { id: "user-mgmt-role", label: "Role" }] },
  { id: "settings", label: "Settings", children: [{ id: "settings-profile", label: "Profile" }, { id: "settings-system", label: "System Config" }] },
];

/* ══════════════════════════════════════════════
   CLIMATE STATS & FORECAST ENGINE
   ══════════════════════════════════════════════ */
const MONTHS_L = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const SITES_LIST = [["LMO","PIT OS"],["BMO1","PIT K12"],["BMO2","PIT E"],["BMO3","PIT S2"],["GMO","PIT L"],["PMO","PIT H"],["SMO","PIT C2"]];
const CLIMATE = {Jan:{rf:368,p:.65,d:4.0,f:1.8},Feb:{rf:310,p:.72,d:3.5,f:1.9},Mar:{rf:245,p:.52,d:3.2,f:1.5},Apr:{rf:155,p:.35,d:2.0,f:1.2},May:{rf:210,p:.55,d:3.0,f:1.6},Jun:{rf:180,p:.50,d:3.0,f:1.4},Jul:{rf:120,p:.38,d:2.8,f:1.3},Aug:{rf:85,p:.22,d:3.2,f:1.4},Sep:{rf:55,p:.15,d:2.5,f:1.1},Oct:{rf:145,p:.42,d:4.0,f:1.6},Nov:{rf:260,p:.55,d:3.8,f:1.8},Dec:{rf:320,p:.62,d:3.6,f:1.7}};
const MODEL_DEFS = [
  {id:"xgboost",name:"XGBoost",color:"#E45A18",bias:0.92,noise:0.18,acc:82},
  {id:"tcn",name:"TCN",color:"#7C48E4",bias:0.95,noise:0.12,acc:86},
  {id:"tft",name:"TFT",color:"#159367",bias:0.97,noise:0.08,acc:89},
  {id:"arima",name:"SARIMAX",color:"#006CEB",bias:0.88,noise:0.22,acc:78},
];
function genForecasts(seed=Date.now()){
  let s=seed;const r=()=>{s=Math.sin(s+1)*43758.5453;return s-Math.floor(s)};
  const now=new Date(),cy=now.getFullYear();
  const fc={monthly:[],weekly:[],daily:[]};
  SITES_LIST.forEach(([site,pit])=>{
    // Monthly: generate Jan 2024 through Dec 2026 (3 full years)
    for(let yr=2024;yr<=2026;yr++){for(let mi=0;mi<12;mi++){const mon=MONTHS_L[mi],b=CLIMATE[mon];
      MODEL_DEFS.forEach(m=>{const rf=Math.max(0,b.rf*m.bias+(r()-.5)*b.rf*m.noise*2),du=Math.max(0,b.d*b.p*30*m.bias+(r()-.5)*20*m.noise),fq=Math.max(0,b.f*b.p*30*m.bias+(r()-.5)*10*m.noise);
        fc.monthly.push({site,pit,period:`${mon} ${yr}`,mi,yr,model:m.id,rainfall:+rf.toFixed(1),duration:+du.toFixed(1),frequency:Math.round(fq),rfMax:+(rf*.25*(.8+r()*.4)).toFixed(1),durMax:+(du*.15*(.8+r()*.4)).toFixed(1),freqMax:Math.round(fq*.2*(.8+r()*.4))});
      });
    }}
    // Weekly: 9 weeks from now
    for(let w=0;w<9;w++){const dt=new Date(now.getTime()+w*7*864e5),mi=dt.getMonth(),b=CLIMATE[MONTHS_L[mi]],wl=`W${w+1} (${dt.getDate()} ${MONTHS_L[mi]})`;
      MODEL_DEFS.forEach(m=>{const rf=Math.max(0,(b.rf/4.3)*m.bias+(r()-.5)*(b.rf/4)*m.noise*2),du=Math.max(0,b.d*b.p*7*m.bias+(r()-.5)*8*m.noise),fq=Math.max(0,b.f*b.p*7*m.bias+(r()-.5)*4*m.noise);
        fc.weekly.push({site,pit,period:wl,week:w,model:m.id,rainfall:+rf.toFixed(1),duration:+du.toFixed(1),frequency:Math.round(fq),rfMax:+(rf*.4*(.7+r()*.6)).toFixed(1),durMax:+(du*.2*(.7+r()*.6)).toFixed(1),freqMax:Math.ceil(fq*.25*(.7+r()*.6))});
      });
    }
    // Daily: 14 days from now
    for(let d=0;d<14;d++){const dt=new Date(now.getTime()+d*864e5),mi=dt.getMonth(),b=CLIMATE[MONTHS_L[mi]],dl=`${dt.getDate()}-${MONTHS_L[mi]}-${String(dt.getFullYear()).slice(2)}`;
      MODEL_DEFS.forEach(m=>{const rain=r()<b.p*m.bias,rf=rain?Math.max(.5,(r()*b.rf/12)*(.6+r()*.8)):0,du=rain?Math.max(.1,b.d*(.5+r()*1)):0,fq=rain?Math.max(1,Math.round(b.f*(.5+r()*1))):0;
        fc.daily.push({site,pit,period:dl,day:d,date:dt.toISOString().slice(0,10),model:m.id,rainfall:+rf.toFixed(1),duration:+du.toFixed(1),frequency:fq,rfMax:+rf.toFixed(1),durMax:+du.toFixed(1),freqMax:fq});
      });
    }
  });
  const bestModels={};["monthly","weekly","daily"].forEach(hz=>{bestModels[hz]=MODEL_DEFS.reduce((a,b)=>(b.bias-b.noise*.5)>(a.bias-a.noise*.5)?b:a).id});
  return{forecasts:fc,bestModels,generatedAt:new Date().toISOString()};
}

/* ══════════════════════════════════════════════
   ICONS (inline SVGs)
   ══════════════════════════════════════════════ */
const I = {
  plus: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  edit: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  trash: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>,
  x: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  search: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  eye: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
  save: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>,
  upload: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
  retry: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>,
  mail: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22 6 12 13 2 6"/></svg>,
  chev: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>,
  pin: (c) => <svg width="14" height="14" viewBox="0 0 24 24" fill={c} style={{verticalAlign:"-2px",marginRight:6}}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3" fill="white"/></svg>,
  info: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>,
  warn: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  check: <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="white" strokeWidth="2"><polyline points="2 6 5 9 10 3"/></svg>,
  layers: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>,
  loc: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>,
  users: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  dash: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  sun: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>,
  cog: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9c-.04-.6-.34-1.17-.83-1.56L3.7 7.38a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51c.6.26 1.3.15 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06c-.48.48-.59 1.17-.33 1.82v.18c.26.6.78 1.02 1.39 1.09H21a2 2 0 0 1 0 4h-.09c-.6.08-1.13.5-1.39 1.09z"/></svg>,
  logout: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  chevL: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>,
  db: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>,
  chart: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  file: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
  cols: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/></svg>,
  down: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
  clock: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
};

const uid = () => Math.random().toString(36).substr(2, 9);

/* ══════════════════════════════════════════════
   MAIN APP
   ══════════════════════════════════════════════ */
export default function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}@keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}`;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  const [page, setPage] = useState("dashboard");
  const [subTab, setSubTab] = useState("users");
  const [llmTab, setLlmTab] = useState("context");
  const [collapsed, setCollapsed] = useState(false);

  // DB State — persisted to storage
  const [users, setUsers] = useState(initialUsers);
  const [roles, setRoles] = useState(initialRoles);
  const [locations, setLocations] = useState(initialLocations);
  const [docs, setDocs] = useState(initialDocs);
  const [context, setContext] = useState(initialContext);
  const [datasetLibs, setDatasetLibs] = useState(initialDatasetLibs);
  const [uploadHistory, setUploadHistory] = useState(initialUploadHistory);
  const [uploadTab, setUploadTab] = useState("setting");
  const [forecastData, setForecastData] = useState(null);
  const [forecastTab, setForecastTab] = useState("map");
  const [monitorTab, setMonitorTab] = useState("akurasi");

  // ── Persistent Storage: Load on mount ──
  const dbReadyRef = useRef(false);

  useEffect(() => {
    const loadDb = async () => {
      const load = async (key, fallback) => {
        try {
          const r = await window.storage.get(key);
          return r?.value ? JSON.parse(r.value) : fallback;
        } catch { return fallback; }
      };
      const [u, r, l, d, c, dl, uh, fd] = await Promise.all([
        load(DB_KEYS.users, initialUsers),
        load(DB_KEYS.roles, initialRoles),
        load(DB_KEYS.locations, initialLocations),
        load(DB_KEYS.docs, initialDocs),
        load(DB_KEYS.context, initialContext),
        load(DB_KEYS.datasetLibs, initialDatasetLibs),
        load(DB_KEYS.uploadHistory, initialUploadHistory),
        load(DB_KEYS.forecastData, null),
      ]);
      setUsers(u); setRoles(r); setLocations(l); setDocs(d);
      setContext(c); setDatasetLibs(dl); setUploadHistory(uh);
      if(fd) setForecastData(fd);
      dbReadyRef.current = true;
      setDbReady(true);
    };
    loadDb();
  }, []);

  // ── Persistent Storage: Auto-save on change ──
  const persist = useCallback((key, data) => {
    if (!dbReadyRef.current) return;
    window.storage.set(key, JSON.stringify(data)).catch(() => {});
  }, []);

  useEffect(() => { persist(DB_KEYS.users, users); }, [users, persist]);
  useEffect(() => { persist(DB_KEYS.roles, roles); }, [roles, persist]);
  useEffect(() => { persist(DB_KEYS.locations, locations); }, [locations, persist]);
  useEffect(() => { persist(DB_KEYS.docs, docs); }, [docs, persist]);
  useEffect(() => { persist(DB_KEYS.context, context); }, [context, persist]);
  useEffect(() => { persist(DB_KEYS.datasetLibs, datasetLibs); }, [datasetLibs, persist]);
  useEffect(() => { persist(DB_KEYS.uploadHistory, uploadHistory); }, [uploadHistory, persist]);
  useEffect(() => { if(forecastData) persist(DB_KEYS.forecastData, forecastData); }, [forecastData, persist]);

  // ── Reset Database ──
  // (defined after showToast below)

  // Dialog state
  const [dialog, setDialog] = useState(null);
  const [editItem, setEditItem] = useState(null);
  const [toast, setToast] = useState(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");
  const [showForgot, setShowForgot] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const showToast = useCallback((msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const resetDatabase = useCallback(async () => {
    setDialog("resetting");
    try {
      await Promise.all(Object.values(DB_KEYS).map(k => window.storage.delete(k).catch(()=>{})));
    } catch {}
    setUsers(initialUsers);
    setRoles(initialRoles);
    setLocations(initialLocations);
    setDocs(initialDocs);
    setContext(initialContext);
    setDatasetLibs(initialDatasetLibs);
    setUploadHistory(initialUploadHistory);
    setForecastData(null);
    setDialog(null);
    showToast("Database berhasil di-reset ke data awal");
  }, [showToast]);

  // ── DB Stats helper ──
  const dbStats = { users: users.length, roles: roles.length, locations: locations.length, docs: docs.length, datasetLibs: datasetLibs.length, uploadHistory: uploadHistory.length };

  const handleLogin = () => {
    if (!loginEmail || !loginPass) { setLoginError("Email dan password wajib diisi"); return; }
    const user = users.find(u => u.email.toLowerCase() === loginEmail.toLowerCase());
    if (!user) { setLoginError("Email tidak ditemukan di sistem"); return; }
    if (user.status === "inactive") { setLoginError("Akun sudah dinonaktifkan. Hubungi admin."); return; }
    if (user.status === "pending") { setLoginError("Akun belum diaktivasi. Cek email undangan."); return; }
    if ((user.password || "1234") !== loginPass) { setLoginError("Email atau password salah"); return; }
    const role = roles.find(r => r.id === user.roleId);
    setCurrentUser({ ...user, role });
    setLoginError("");
    setLoggedIn(true);
    setPage("dashboard");
  };

  const handleLogout = () => {
    setLoggedIn(false); setCurrentUser(null);
    setLoginEmail(""); setLoginPass(""); setPage("dashboard");
  };

  // ── Loading screen while DB loads ──
  if (!dbReady) {
    return (
      <div style={{...S.loginPage, alignItems:"center", justifyContent:"center"}}>
        <div style={{textAlign:"center"}}>
          <div style={{width:56,height:56,borderRadius:14,background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}>{I.sun}</div>
          <h3 style={{...T.h5,color:"var(--n1000)",marginBottom:8}}>AI Weather</h3>
          <div style={{display:"flex",alignItems:"center",gap:8,justifyContent:"center"}}>
            <span style={{display:"inline-block",width:18,height:18,border:"2px solid var(--p)",borderTopColor:"transparent",borderRadius:"50%",animation:"spin 1s linear infinite"}} />
            <span style={{...T.br,color:"var(--n500)"}}>Memuat database lokal...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div style={S.loginPage}>
        <div style={S.loginLeft}>
          <div style={S.loginCard}>
            <div style={S.loginLogo}>
              <div style={{width:40,height:40,borderRadius:10,background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center"}}>{I.sun}</div>
              <span style={{fontSize:"1.5rem",fontWeight:700,color:"var(--n1000)"}}>AI <span style={{color:"var(--p)"}}>Weather</span></span>
            </div>
            <h3 style={{...T.h4,color:"var(--n1000)",marginBottom:4}}>Selamat Datang</h3>
            <p style={{...T.br,color:"var(--n500)",marginBottom:24}}>Masuk ke akun Anda untuk mengakses platform prediksi cuaca</p>
            {loginError && <div style={{...S.notif,background:"var(--r50)",color:"var(--r700)",borderColor:"var(--r200)",marginBottom:16}}>{I.warn} {loginError}</div>}
            <div style={{display:"flex",flexDirection:"column",gap:20}}>
              <HzInput label="Email" value={loginEmail} onChange={setLoginEmail} placeholder="Masukkan email" />
              <HzInput label="Password" value={loginPass} onChange={setLoginPass} type={showPass?"text":"password"} placeholder="Masukkan password"
                suffix={<button onClick={()=>setShowPass(!showPass)} style={S.iconBtn}>{I.eye}</button>} />
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{...T.bs,color:"var(--n500)"}}>
                  <Checkbox checked={false} />  Ingat saya
                </span>
                <a style={{...T.br,color:"var(--p)",cursor:"pointer"}} onClick={()=>{setShowForgot(!showForgot);setForgotSent(false)}}>Lupa Password?</a>
              </div>
              <button style={{...S.btn,...S.btnPrimary,...S.btnLg,width:"100%"}} onClick={handleLogin}>Masuk</button>
            </div>
            {/* Test credentials hint */}
            <div style={{marginTop:20,borderTop:"1px solid var(--n200)",paddingTop:16}}>
              <span style={{...T.bs,fontWeight:600,color:"var(--n600)",display:"block",marginBottom:8}}>Demo Accounts (password: 1234)</span>
              <div style={{display:"flex",flexDirection:"column",gap:4}}>
                {[
                  {email:"budi@mining.co.id",role:"Admin",desc:"Full akses"},
                  {email:"siti@mining.co.id",role:"Data Operator",desc:"Upload & forecast"},
                  {email:"dewi@agritech.com",role:"Ops Manager",desc:"Forecast & monitoring"},
                  {email:"andi@energy.id",role:"Viewer",desc:"Read-only forecast"},
                ].map(a=>(
                  <div key={a.email} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 8px",borderRadius:6,cursor:"pointer",background:"var(--n50)",fontSize:".75rem"}} onClick={()=>{setLoginEmail(a.email);setLoginPass("1234");setLoginError("")}}>
                    <span style={{...S.badge,...S.badgeInfo,fontSize:".6rem"}}>{a.role}</span>
                    <span style={{color:"var(--n700)",fontWeight:500}}>{a.email}</span>
                    <span style={{color:"var(--n400)",marginLeft:"auto"}}>{a.desc}</span>
                  </div>
                ))}
              </div>
            </div>
            {showForgot && (
              <div style={{marginTop:24,borderTop:"1px solid var(--n200)",paddingTop:24}}>
                <h4 style={{...T.h6,color:"var(--n1000)",marginBottom:4}}>Lupa Password</h4>
                <p style={{...T.bs,color:"var(--n500)",marginBottom:16}}>Masukkan email Anda, kami akan mengirimkan link reset.</p>
                <HzInput label="Email" placeholder="Masukkan email terdaftar" />
                <div style={{display:"flex",gap:12,marginTop:16}}>
                  <button style={{...S.btn,...S.btnSec,...S.btnMd}} onClick={()=>setShowForgot(false)}>Kembali</button>
                  <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={()=>setForgotSent(true)}>Kirim Link Reset</button>
                </div>
                {forgotSent && <div style={{...S.notif,background:"var(--g50)",color:"var(--g700)",borderColor:"var(--g200)",marginTop:12}}>{I.info} Jika email terdaftar, link reset telah dikirim ke inbox Anda.</div>}
              </div>
            )}
          </div>
        </div>
        <div style={S.loginRight}>
          <div style={{position:"relative",zIndex:1,textAlign:"center",maxWidth:400}}>
            <div style={{width:100,height:100,borderRadius:"50%",background:"rgba(255,255,255,.15)",margin:"0 auto 24px",display:"flex",alignItems:"center",justifyContent:"center"}}>
              <svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72l1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
            </div>
            <h2 style={{fontSize:"1.75rem",fontWeight:700,marginBottom:12,color:"#fff"}}>Prediksi Cuaca Cerdas</h2>
            <p style={{fontSize:"1rem",opacity:.8,lineHeight:1.6,color:"#fff"}}>Manfaatkan AI untuk prediksi cuaca lokal yang akurat dan rekomendasi operasional untuk bisnis Anda.</p>
          </div>
        </div>
      </div>
    );
  }

  const userPerms = currentUser?.role?.permissions || [];
  const allNavItems = [
    { id: "dashboard", icon: I.dash, label: "Dashboard", perm: "dashboard" },
    { id: "forecast", icon: I.sun, label: "Weather Forecast", subs: [{id:"map",label:"Map View",perm:"forecast-map"},{id:"table",label:"Table View",perm:"forecast-table"}] },
    { id: "upload", icon: I.db, label: "Upload Dataset", subs: [{id:"setting",label:"Setting Dataset",perm:"upload-setting"},{id:"upload-data",label:"Upload Data",perm:"upload-data"},{id:"upload-history",label:"Upload History",perm:"upload-history"}] },
    { id: "monitor", icon: I.chart, label: "Monitoring", subs: [{id:"akurasi",label:"Monitor Akurasi",perm:"monitor-akurasi"},{id:"distribusi",label:"Distribusi Mingguan",perm:"monitor-distribusi"}] },
    { id: "location", icon: I.loc, label: "Location Area", perm: "location" },
    { id: "user-mgmt", icon: I.users, label: "User Management", subs: [{id:"users",label:"User",perm:"user-mgmt-user"},{id:"roles",label:"Role",perm:"user-mgmt-role"}] },
    { id: "llm", icon: I.layers, label: "LLM Knowledge", subs: [{id:"context",label:"Context Setting",perm:"llm-context"},{id:"docs",label:"Document Management",perm:"llm-docs"}] },
  ];

  // Filter nav items based on user permissions
  const navItems = allNavItems.map(n => {
    if (n.subs) {
      const filteredSubs = n.subs.filter(s => userPerms.includes(s.perm));
      if (filteredSubs.length === 0) return null;
      return { ...n, subs: filteredSubs };
    }
    return n.perm && !userPerms.includes(n.perm) ? null : n;
  }).filter(Boolean);

  const pageTitles = { dashboard:"Dashboard", forecast:"Weather Forecast", upload:"Upload Dataset", monitor:"Monitoring & Evaluasi", location:"Location Area", "user-mgmt":"User Management", llm:"LLM Knowledge Configuration" };

  const userInitials = currentUser ? currentUser.name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase() : "??";

  return (
    <div style={S.appLayout}>
      {/* SIDEBAR */}
      <div style={{...S.sidebar,...(collapsed?{width:64}:{})}}>
        <div style={S.sidebarHeader}>
          <div style={S.sidebarLogo}>
            <div style={{width:28,height:28,flexShrink:0,color:"var(--p)"}}>{I.sun}</div>
            {!collapsed && <span>AI Weather</span>}
          </div>
          <button style={S.sidebarToggle} onClick={()=>setCollapsed(!collapsed)}>{I.chevL}</button>
        </div>
        <div style={S.sidebarUser}>
          <div style={S.avatar}>{userInitials}</div>
          {!collapsed && <div style={{overflow:"hidden"}}><div style={S.userName}>{currentUser?.name||"User"}</div><div style={S.userRole}>{currentUser?.role?.name||"Unknown"}</div></div>}
        </div>
        <nav style={S.sidebarNav}>
          {navItems.map(n=>(
            <div key={n.id}>
              <button style={{...S.navItem,...(page===n.id?S.navActive:{})}} onClick={()=>{setPage(n.id);if(n.id==="user-mgmt")setSubTab("users");if(n.id==="llm")setLlmTab("context");if(n.id==="upload")setUploadTab("setting");if(n.id==="forecast")setForecastTab("map");if(n.id==="monitor")setMonitorTab("akurasi")}}>
                <span style={S.navIcon}>{n.icon}</span>
                {!collapsed && <span style={S.navLabel}>{n.label}</span>}
              </button>
              {!collapsed && page===n.id && n.subs && (
                <div style={S.submenu}>
                  {n.subs.map(s=>{
                    const activeTab = n.id==="user-mgmt"?subTab:n.id==="llm"?llmTab:n.id==="upload"?uploadTab:n.id==="forecast"?forecastTab:n.id==="monitor"?monitorTab:null;
                    return <a key={s.id} style={{...S.subItem,...(activeTab===s.id?S.subActive:{})}} onClick={()=>{if(n.id==="user-mgmt")setSubTab(s.id);else if(n.id==="llm")setLlmTab(s.id);else if(n.id==="upload")setUploadTab(s.id);else if(n.id==="forecast")setForecastTab(s.id);else if(n.id==="monitor")setMonitorTab(s.id)}}>{s.label}</a>;
                  })}
                </div>
              )}
            </div>
          ))}
        </nav>
        <div style={S.sidebarFooter}>
          <button style={S.navItem} onClick={()=>setDialog("db-manage")}><span style={S.navIcon}>{I.db}</span>{!collapsed && <span style={S.navLabel}>Database</span>}</button>
          <button style={S.navItem} onClick={handleLogout}><span style={S.navIcon}>{I.logout}</span>{!collapsed && <span style={S.navLabel}>Keluar</span>}</button>
        </div>
      </div>

      {/* MAIN */}
      <div style={S.appMain}>
        <div style={S.topbar}>
          <span style={{...T.ls,color:"var(--n1000)"}}>{pageTitles[page]||""}</span>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <span style={{...S.badge,background:"var(--g50)",color:"var(--g700)",display:"flex",alignItems:"center",gap:4,cursor:"pointer"}} onClick={()=>setDialog("db-manage")}>
              <span style={{width:6,height:6,borderRadius:"50%",background:"var(--g500)"}} />
              DB Active
            </span>
            <span style={{...T.br,color:"var(--n500)"}}>{new Date().toLocaleDateString("id-ID",{weekday:"long",year:"numeric",month:"long",day:"numeric"})}</span>
          </div>
        </div>
        <div style={S.content}>
          {page==="user-mgmt" && <UserMgmt {...{users,setUsers,roles,setRoles,subTab,setSubTab,dialog,setDialog,editItem,setEditItem,showToast}} />}
          {page==="location" && <LocationArea {...{locations,setLocations,dialog,setDialog,editItem,setEditItem,showToast}} />}
          {page==="llm" && <LLMKnowledge {...{llmTab,setLlmTab,docs,setDocs,context,setContext,dialog,setDialog,editItem,setEditItem,showToast,roles}} />}
          {page==="upload" && <UploadDataset {...{uploadTab,setUploadTab,datasetLibs,setDatasetLibs,uploadHistory,setUploadHistory,locations,dialog,setDialog,editItem,setEditItem,showToast}} />}
          {page==="dashboard" && <DashboardPage {...{forecastData,setForecastData,locations,showToast,setPage}} />}
          {page==="forecast" && <ForecastPage {...{forecastTab,setForecastTab,forecastData,setForecastData,locations,showToast,context}} />}
          {page==="monitor" && <MonitoringPage {...{monitorTab,setMonitorTab,forecastData}} />}
        </div>
      </div>

      {/* DATABASE MANAGEMENT DIALOG */}
      {dialog==="db-manage" && (
        <div style={S.overlay} onClick={()=>setDialog(null)}>
          <div style={{...S.dialog,maxWidth:520}} onClick={e=>e.stopPropagation()}>
            <div style={S.dialogHeader}>
              <span style={{...T.h6,color:"var(--n1000)"}}>Local Database</span>
              <button style={S.dialogClose} onClick={()=>setDialog(null)}>{I.x}</button>
            </div>
            <div style={S.dialogBody}>
              <div style={{...S.notif,background:"var(--g50)",color:"var(--g700)",borderColor:"var(--g200)",marginBottom:20}}>
                {I.info} <span>Database lokal aktif. Semua perubahan CRUD tersimpan otomatis dan bertahan antar sesi.</span>
              </div>
              <div style={{marginBottom:20}}>
                <span style={{...T.rs,color:"var(--n900)",marginBottom:12,display:"block"}}>Data Records</span>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                  {[
                    {label:"Users",count:dbStats.users,icon:I.users,color:"var(--b500)"},
                    {label:"Roles",count:dbStats.roles,icon:I.layers,color:"#6B21A8"},
                    {label:"Locations",count:dbStats.locations,icon:I.loc,color:"var(--g500)"},
                    {label:"LLM Documents",count:dbStats.docs,icon:I.file,color:"var(--o500)"},
                    {label:"Dataset Libraries",count:dbStats.datasetLibs,icon:I.db,color:"var(--p)"},
                    {label:"Upload History",count:dbStats.uploadHistory,icon:I.upload,color:"var(--y500)"},
                  ].map(s=>(
                    <div key={s.label} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",background:"var(--n50)",borderRadius:8,border:"1px solid var(--n100)"}}>
                      <div style={{width:32,height:32,borderRadius:8,background:s.color+"18",color:s.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{s.icon}</div>
                      <div>
                        <div style={{...T.bs,color:"var(--n500)"}}>{s.label}</div>
                        <div style={{...T.rs,color:"var(--n1000)"}}>{s.count} records</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{borderTop:"1px solid var(--n200)",paddingTop:16}}>
                <span style={{...T.rs,color:"var(--n900)",display:"block",marginBottom:4}}>Storage Keys</span>
                <div style={{display:"flex",flexWrap:"wrap",gap:4,marginBottom:12}}>
                  {Object.values(DB_KEYS).map(k=><span key={k} style={{...S.badge,...S.badgeNeutral,fontFamily:"monospace",fontSize:".65rem"}}>{k}</span>)}
                </div>
              </div>
            </div>
            <div style={S.dialogFooter}>
              <button style={{...S.btn,...S.btnMd,background:"var(--r500)",color:"#fff",border:"none"}} onClick={()=>setDialog("confirm-reset")}>{I.trash} Reset Database</button>
              <button style={{...S.btn,...S.btnSec,...S.btnMd}} onClick={()=>setDialog(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* RESET CONFIRMATION */}
      {dialog==="confirm-reset" && (
        <ConfirmDialog
          title="Reset Database"
          msg="Semua data akan dikembalikan ke data awal (default). Perubahan yang sudah dibuat akan hilang permanen."
          onClose={()=>setDialog("db-manage")}
          onConfirm={resetDatabase}
        />
      )}

      {/* RESETTING OVERLAY */}
      {dialog==="resetting" && (
        <div style={S.overlay}>
          <div style={{textAlign:"center",color:"#fff"}}>
            <span style={{display:"inline-block",width:32,height:32,border:"3px solid #fff",borderTopColor:"transparent",borderRadius:"50%",animation:"spin 1s linear infinite",marginBottom:12}} />
            <div style={{...T.rs}}>Mereset database...</div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && <div style={{position:"fixed",top:24,right:24,zIndex:100,...S.notif,background:toast.type==="success"?"var(--g50)":"var(--r50)",color:toast.type==="success"?"var(--g700)":"var(--r700)",borderColor:toast.type==="success"?"var(--g200)":"var(--r200)",boxShadow:"0 4px 16px rgba(0,0,0,.1)"}}>{toast.msg}</div>}
    </div>
  );
}

/* ══════════════════════════════════════════════
   USER MANAGEMENT PAGE
   ══════════════════════════════════════════════ */
function UserMgmt({ users, setUsers, roles, setRoles, subTab, setSubTab, dialog, setDialog, editItem, setEditItem, showToast }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState({ name:"", email:"", company:"", roleId:"", id:null });
  const [roleForm, setRoleForm] = useState({ name:"", description:"", permissions:[], id:null });

  const openUserDialog = (user=null) => {
    setForm(user ? { name:user.name, email:user.email, company:user.company, roleId:user.roleId, id:user.id } : { name:"", email:"", company:"", roleId:"", id:null });
    setDialog("user");
  };
  const saveUser = () => {
    if (!form.name||!form.email||!form.roleId||!form.company) return;
    if (form.id) {
      setUsers(prev=>prev.map(u=>u.id===form.id?{...u,...form}:u));
      showToast("User berhasil diperbarui");
    } else {
      if (users.find(u=>u.email===form.email)) { showToast("Email sudah terdaftar","error"); return; }
      setUsers(prev=>[...prev,{...form,id:uid(),status:"pending"}]);
      showToast("Undangan berhasil dikirim");
    }
    setDialog(null);
  };
  const deleteUser = (id) => { setEditItem(id); setDialog("deleteUser"); };
  const confirmDeleteUser = () => { setUsers(prev=>prev.filter(u=>u.id!==editItem)); setDialog(null); showToast("User berhasil dihapus"); };
  const toggleUserStatus = (id) => {
    setUsers(prev=>prev.map(u=>u.id===id?{...u,status:u.status==="active"?"inactive":"active"}:u));
  };

  const openRoleDialog = (role=null) => {
    setRoleForm(role ? { name:role.name, description:role.description, permissions:[...role.permissions], id:role.id } : { name:"", description:"", permissions:["dashboard"], id:null });
    setDialog("role");
  };
  const saveRole = () => {
    if (!roleForm.name) return;
    if (roleForm.id) {
      setRoles(prev=>prev.map(r=>r.id===roleForm.id?{...r,...roleForm}:r));
      showToast("Role berhasil diperbarui");
    } else {
      setRoles(prev=>[...prev,{...roleForm,id:uid(),isDefault:false}]);
      showToast("Role berhasil dibuat");
    }
    setDialog(null);
  };
  const deleteRole = (id) => {
    const role = roles.find(r=>r.id===id);
    if (role?.isDefault) return;
    if (users.some(u=>u.roleId===id&&u.status!=="inactive")) { showToast("Role sedang digunakan, tidak bisa dihapus","error"); return; }
    setEditItem(id); setDialog("deleteRole");
  };
  const confirmDeleteRole = () => { setRoles(prev=>prev.filter(r=>r.id!==editItem)); setDialog(null); showToast("Role berhasil dihapus"); };

  const togglePerm = (permId) => {
    const menu = MENU_TREE.find(m=>m.id===permId||m.children.some(c=>c.id===permId));
    let newPerms = [...roleForm.permissions];
    if (menu && menu.children.length > 0 && menu.id === permId) {
      const allChildIds = menu.children.map(c=>c.id);
      const allChecked = allChildIds.every(c=>newPerms.includes(c));
      if (allChecked) newPerms = newPerms.filter(p=>!allChildIds.includes(p)&&p!==permId);
      else { allChildIds.forEach(c=>{if(!newPerms.includes(c))newPerms.push(c)}); if(!newPerms.includes(permId))newPerms.push(permId); }
    } else {
      if (newPerms.includes(permId)) newPerms = newPerms.filter(p=>p!==permId);
      else newPerms.push(permId);
    }
    setRoleForm({...roleForm, permissions:newPerms});
  };

  const filteredUsers = users.filter(u => {
    if (filter!=="all" && u.status!==filter) return false;
    if (search && !u.name.toLowerCase().includes(search.toLowerCase()) && !u.email.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <>
      <div style={{display:"flex",gap:0,borderBottom:"2px solid var(--n200)",marginBottom:24}}>
        {["users","roles"].map(t=>(
          <button key={t} style={{...S.tab,...(subTab===t?S.tabActive:{})}} onClick={()=>setSubTab(t)}>{t==="users"?"User":"Role"}</button>
        ))}
      </div>

      {subTab==="users" && (
        <>
          <div style={S.pageHeader}>
            <div><h2 style={{...T.h5,color:"var(--n1000)"}}>Daftar User</h2><p style={{...T.br,color:"var(--n500)"}}>Kelola semua pengguna yang terdaftar di platform</p></div>
            <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={()=>openUserDialog()}>{I.plus} Undang User</button>
          </div>
          <div style={S.card}>
            <div style={{display:"flex",gap:12,alignItems:"center",marginBottom:16,flexWrap:"wrap"}}>
              <div style={{maxWidth:300,flex:1}}><HzInput icon={I.search} value={search} onChange={setSearch} placeholder="Cari nama atau email..." small /></div>
              <div style={{display:"flex",gap:8}}>
                {[["all","Semua"],["active","Aktif"],["inactive","Non-aktif"],["pending","Pending"]].map(([v,l])=>(
                  <span key={v} style={{...S.chip,...(filter===v?S.chipActive:{})}} onClick={()=>setFilter(v)}>{l}</span>
                ))}
              </div>
            </div>
            <div style={S.tableWrap}>
              <table style={S.table}>
                <thead><tr>
                  <th style={S.th}>Nama</th><th style={S.th}>Email</th><th style={S.th}>Perusahaan</th><th style={S.th}>Role</th><th style={S.th}>Status</th><th style={S.th}>Aksi</th>
                </tr></thead>
                <tbody>
                  {filteredUsers.map(u=>(
                    <tr key={u.id} style={S.tr}>
                      <td style={{...S.td,fontWeight:600}}>{u.name}</td>
                      <td style={S.td}>{u.email}</td>
                      <td style={S.td}>{u.company}</td>
                      <td style={S.td}>{roles.find(r=>r.id===u.roleId)?.name||"—"}</td>
                      <td style={S.td}><Badge status={u.status} /></td>
                      <td style={S.td}>
                        <div style={{display:"flex",gap:4}}>
                          <button style={S.iconBtn} onClick={()=>openUserDialog(u)}>{I.edit}</button>
                          {u.status==="pending" && <button style={{...S.iconBtn,color:"var(--o500)"}} onClick={()=>showToast("Undangan berhasil dikirim ulang")}>{I.retry}</button>}
                          <button style={{...S.iconBtn,color:"var(--r500)"}} onClick={()=>deleteUser(u.id)}>{I.trash}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length===0 && <tr><td colSpan={6} style={{...S.td,textAlign:"center",color:"var(--n400)",padding:32}}>Tidak ada data</td></tr>}
                </tbody>
              </table>
            </div>
            <div style={S.pagination}><span style={{...T.bs,color:"var(--n500)"}}>Menampilkan {filteredUsers.length} dari {users.length} user</span></div>
          </div>
        </>
      )}

      {subTab==="roles" && (
        <>
          <div style={S.pageHeader}>
            <div><h2 style={{...T.h5,color:"var(--n1000)"}}>Manajemen Role</h2><p style={{...T.br,color:"var(--n500)"}}>Atur hak akses pengguna berdasarkan role</p></div>
            <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={()=>openRoleDialog()}>{I.plus} Tambah Role</button>
          </div>
          <div style={S.card}>
            <div style={S.tableWrap}>
              <table style={S.table}>
                <thead><tr>
                  <th style={S.th}>Nama Role</th><th style={S.th}>Deskripsi</th><th style={S.th}>User</th><th style={S.th}>Status</th><th style={S.th}>Aksi</th>
                </tr></thead>
                <tbody>
                  {roles.map(r=>(
                    <tr key={r.id} style={S.tr}>
                      <td style={{...S.td,fontWeight:600}}>{r.name}</td>
                      <td style={S.td}>{r.description}</td>
                      <td style={S.td}>{users.filter(u=>u.roleId===r.id).length}</td>
                      <td style={S.td}>{r.isDefault ? <Badge status="default"/> : <Badge status="active"/>}</td>
                      <td style={S.td}>
                        {r.isDefault ? <span style={{...T.bs,color:"var(--n400)"}}>Tidak dapat diubah</span> : (
                          <div style={{display:"flex",gap:4}}>
                            <button style={S.iconBtn} onClick={()=>openRoleDialog(r)}>{I.edit}</button>
                            <button style={{...S.iconBtn,color:"var(--r500)"}} onClick={()=>deleteRole(r.id)}>{I.trash}</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* USER DIALOG */}
      {dialog==="user" && (
        <Dialog title={form.id?"Edit User":"Undang User Baru"} onClose={()=>setDialog(null)} onSave={saveUser} saveLabel={form.id?"Simpan":"Kirim Undangan"} saveIcon={form.id?I.save:I.mail}>
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <HzInput label="Nama Lengkap" value={form.name} onChange={v=>setForm({...form,name:v})} placeholder="Masukkan nama lengkap" />
            <HzInput label="Email" value={form.email} onChange={v=>setForm({...form,email:v})} placeholder="Masukkan email" type="email" />
            <HzSelect label="Role" value={form.roleId} options={roles.map(r=>({value:r.id,label:r.name}))} onChange={v=>setForm({...form,roleId:v})} placeholder="Pilih role" />
            <HzInput label="Nama Perusahaan" value={form.company} onChange={v=>setForm({...form,company:v})} placeholder="Masukkan nama perusahaan" />
          </div>
        </Dialog>
      )}

      {/* ROLE DIALOG */}
      {dialog==="role" && (
        <Dialog title={roleForm.id?"Edit Role":"Tambah Role Baru"} onClose={()=>setDialog(null)} onSave={saveRole} saveLabel="Simpan Role" wide>
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <HzInput label="Nama Role" value={roleForm.name} onChange={v=>setRoleForm({...roleForm,name:v})} placeholder="Masukkan nama role" />
            <HzInput label="Deskripsi" value={roleForm.description} onChange={v=>setRoleForm({...roleForm,description:v})} placeholder="Deskripsi singkat" />
            <div>
              <p style={{...T.rs,color:"var(--n900)",marginBottom:8}}>Hak Akses Halaman</p>
              <div style={{display:"flex",flexDirection:"column",gap:2}}>
                {MENU_TREE.map(m=>(
                  <div key={m.id}>
                    <div style={S.permItem} onClick={()=>togglePerm(m.id)}>
                      <Checkbox checked={m.children.length>0?m.children.every(c=>roleForm.permissions.includes(c.id)):roleForm.permissions.includes(m.id)} />
                      <span style={{...T.br,fontWeight:m.children.length>0?600:400}}>{m.label}</span>
                    </div>
                    {m.children.length>0 && (
                      <div style={{paddingLeft:32}}>
                        {m.children.map(c=>(
                          <div key={c.id} style={S.permItem} onClick={()=>togglePerm(c.id)}>
                            <Checkbox checked={roleForm.permissions.includes(c.id)} />
                            <span style={T.br}>{c.label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {/* DELETE CONFIRMS */}
      {dialog==="deleteUser" && <ConfirmDialog title="Hapus User" msg="Apakah Anda yakin ingin menghapus user ini?" onClose={()=>setDialog(null)} onConfirm={confirmDeleteUser} />}
      {dialog==="deleteRole" && <ConfirmDialog title="Hapus Role" msg="Apakah Anda yakin ingin menghapus role ini?" onClose={()=>setDialog(null)} onConfirm={confirmDeleteRole} />}
    </>
  );
}

/* ══════════════════════════════════════════════
   LOCATION AREA PAGE
   ══════════════════════════════════════════════ */
function LocationArea({ locations, setLocations, dialog, setDialog, editItem, setEditItem, showToast }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState({ name:"", type:"main", parentId:null, lat:"", lng:"", active:true, id:null });

  const openForm = (loc=null) => {
    setForm(loc ? { name:loc.name, type:loc.type, parentId:loc.parentId, lat:String(loc.lat), lng:String(loc.lng), active:loc.active, id:loc.id } : { name:"", type:"main", parentId:null, lat:"", lng:"", active:true, id:null });
    setDialog("location");
  };
  const saveLoc = () => {
    const lat = parseFloat(form.lat), lng = parseFloat(form.lng);
    if (!form.name||isNaN(lat)||isNaN(lng)) { showToast("Semua field wajib diisi","error"); return; }
    if (lat<-90||lat>90) { showToast("Latitude harus -90 s/d 90","error"); return; }
    if (lng<-180||lng>180) { showToast("Longitude harus -180 s/d 180","error"); return; }
    if (form.type==="sub"&&!form.parentId) { showToast("Pilih parent main location","error"); return; }
    const dup = locations.find(l=>l.name.toLowerCase()===form.name.toLowerCase()&&l.id!==form.id);
    if (dup) { showToast("Nama lokasi sudah digunakan","error"); return; }

    if (form.id) {
      setLocations(prev=>prev.map(l=>l.id===form.id?{...l,name:form.name,type:form.type,parentId:form.type==="main"?null:form.parentId,lat,lng,active:form.active}:l));
      showToast("Lokasi berhasil diperbarui");
    } else {
      setLocations(prev=>[...prev,{id:uid(),name:form.name,type:form.type,parentId:form.type==="main"?null:form.parentId,lat,lng,active:form.active}]);
      showToast("Lokasi berhasil ditambahkan");
    }
    setDialog(null);
  };
  const toggleActive = (id) => {
    const loc = locations.find(l=>l.id===id);
    const newActive = !loc.active;
    setLocations(prev=>prev.map(l=>{
      if (l.id===id) return {...l, active: newActive};
      if (!newActive && loc.type==="main" && l.parentId===id) return {...l, active: false};
      return l;
    }));
    showToast(newActive?"Lokasi diaktifkan":"Lokasi dinonaktifkan");
  };

  const mainLocs = locations.filter(l=>l.type==="main");
  const sorted = [];
  mainLocs.forEach(m=>{
    if (filter!=="all" && ((filter==="active"&&!m.active)||(filter==="inactive"&&m.active))) return;
    if (search && !m.name.toLowerCase().includes(search.toLowerCase())) {
      const subs = locations.filter(s=>s.parentId===m.id&&s.name.toLowerCase().includes(search.toLowerCase()));
      if (subs.length===0) return;
      sorted.push(m);
      subs.forEach(s=>sorted.push(s));
      return;
    }
    sorted.push(m);
    locations.filter(s=>s.parentId===m.id).forEach(s=>{
      if (filter==="all"||(filter==="active"&&s.active)||(filter==="inactive"&&!s.active)) sorted.push(s);
    });
  });

  return (
    <>
      <div style={S.pageHeader}>
        <div><h2 style={{...T.h5,color:"var(--n1000)"}}>Location Area</h2><p style={{...T.br,color:"var(--n500)"}}>Kelola lokasi dan area prediksi cuaca</p></div>
        <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={()=>openForm()}>{I.plus} Tambah Lokasi</button>
      </div>
      <div style={{...S.notif,background:"var(--b50)",color:"var(--b700)",borderColor:"var(--b200)",marginBottom:20}}>{I.info} <span>Data yang di-upload harus sesuai dengan location area yang aktif.</span></div>
      <div style={{...S.card,padding:0}}>
        <div style={{padding:"16px 24px",display:"flex",gap:12,alignItems:"center",borderBottom:"1px solid var(--n100)",flexWrap:"wrap"}}>
          <div style={{maxWidth:300,flex:1}}><HzInput icon={I.search} value={search} onChange={setSearch} placeholder="Cari lokasi..." small /></div>
          <div style={{display:"flex",gap:8}}>
            {[["all","Semua"],["active","Aktif"],["inactive","Non-aktif"]].map(([v,l])=>(
              <span key={v} style={{...S.chip,...(filter===v?S.chipActive:{})}} onClick={()=>setFilter(v)}>{l}</span>
            ))}
          </div>
        </div>
        <div style={{...S.tableWrap,border:"none",borderRadius:0}}>
          <table style={S.table}>
            <thead><tr>
              <th style={S.th}>Nama Lokasi</th><th style={S.th}>Type</th><th style={S.th}>Parent</th><th style={S.th}>Latitude</th><th style={S.th}>Longitude</th><th style={S.th}>Status</th><th style={S.th}>Aksi</th>
            </tr></thead>
            <tbody>
              {sorted.map(l=>(
                <tr key={l.id} style={{...S.tr,...(!l.active?{opacity:.55}:{})}}>
                  <td style={{...S.td,fontWeight:l.type==="main"?600:500}}>
                    {l.type==="sub" && <span style={{color:"var(--n400)",marginRight:6}}>└</span>}
                    {l.type==="main" && I.pin(l.active?"var(--p)":"var(--n400)")}
                    {l.name}
                  </td>
                  <td style={S.td}><span style={{...S.badge,...(l.type==="main"?S.badgeInfo:S.badgeNeutral)}}>{l.type==="main"?"Main":"Sub"}</span></td>
                  <td style={{...S.td,color:"var(--n500)"}}>{l.parentId?locations.find(x=>x.id===l.parentId)?.name:"—"}</td>
                  <td style={{...S.td,fontFamily:"monospace",fontSize:".8125rem"}}>{l.lat.toFixed(4)}</td>
                  <td style={{...S.td,fontFamily:"monospace",fontSize:".8125rem"}}>{l.lng.toFixed(4)}</td>
                  <td style={S.td}><Switch checked={l.active} onChange={()=>toggleActive(l.id)} /></td>
                  <td style={S.td}><button style={S.iconBtn} onClick={()=>openForm(l)}>{I.edit}</button></td>
                </tr>
              ))}
              {sorted.length===0 && <tr><td colSpan={7} style={{...S.td,textAlign:"center",color:"var(--n400)",padding:32}}>Tidak ada data</td></tr>}
            </tbody>
          </table>
        </div>
        <div style={S.pagination}><span style={{...T.bs,color:"var(--n500)"}}>Menampilkan {sorted.length} lokasi</span></div>
      </div>

      {dialog==="location" && (
        <Dialog title={form.id?"Edit Lokasi":"Tambah Lokasi Baru"} onClose={()=>setDialog(null)} onSave={saveLoc} saveLabel="Simpan Lokasi">
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <HzInput label="Nama Location" value={form.name} onChange={v=>setForm({...form,name:v})} placeholder="Masukkan nama lokasi" />
            <HzSelect label="Type" value={form.type} options={[{value:"main",label:"Main Location"},{value:"sub",label:"Sub Location"}]} onChange={v=>setForm({...form,type:v,parentId:v==="main"?null:form.parentId})} />
            {form.type==="sub" && (
              <HzSelect label="Parent Main Location" value={form.parentId||""} options={mainLocs.filter(m=>m.id!==form.id).map(m=>({value:m.id,label:m.name}))} onChange={v=>setForm({...form,parentId:v})} placeholder="Pilih main location" />
            )}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
              <HzInput label="Latitude" value={form.lat} onChange={v=>setForm({...form,lat:v})} placeholder="-90 s/d 90" type="number" desc="Range: -90 sampai 90" />
              <HzInput label="Longitude" value={form.lng} onChange={v=>setForm({...form,lng:v})} placeholder="-180 s/d 180" type="number" desc="Range: -180 sampai 180" />
            </div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0"}}>
              <div><span style={{...T.rs,display:"block",color:"var(--n900)"}}>Status Aktif</span><span style={{...T.bs,color:"var(--n500)"}}>Lokasi aktif menerima data dan menghasilkan prediksi</span></div>
              <Switch checked={form.active} onChange={()=>setForm({...form,active:!form.active})} />
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}

/* ══════════════════════════════════════════════
   LLM KNOWLEDGE PAGE
   ══════════════════════════════════════════════ */
function LLMKnowledge({ llmTab, setLlmTab, docs, setDocs, context, setContext, dialog, setDialog, editItem, setEditItem, showToast }) {
  const [showPreview, setShowPreview] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const addDoc = () => {
    const names = ["Laporan_Produksi_Q1.pdf","Data_Cuaca_Historis.csv","Manual_Operasional.docx","Budget_Planning.xlsx"];
    const exts = ["pdf","csv","docx","xls"];
    const i = Math.floor(Math.random()*4);
    const newDoc = { id: uid(), name: names[i], ext: exts[i], size: (Math.random()*10+1).toFixed(1)+" MB", date: new Date().toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"}), status:"processing" };
    setDocs(prev=>[...prev,newDoc]);
    showToast("Dokumen sedang diproses...");
    setTimeout(()=>{ setDocs(prev=>prev.map(d=>d.id===newDoc.id?{...d,status:"ready"}:d)); }, 3000);
  };
  const removeDoc = (id) => { setDeleteId(id); setDialog("deleteDoc"); };
  const confirmDeleteDoc = () => { setDocs(prev=>prev.filter(d=>d.id!==deleteId)); setDialog(null); showToast("Dokumen berhasil dihapus"); };
  const retryDoc = (id) => {
    setDocs(prev=>prev.map(d=>d.id===id?{...d,status:"processing"}:d));
    showToast("Memproses ulang dokumen...");
    setTimeout(()=>{ setDocs(prev=>prev.map(d=>d.id===id?{...d,status:"ready"}:d)); }, 2500);
  };

  const extColor = { pdf:"var(--r500)", docx:"var(--b500)", xls:"var(--g500)", csv:"#7C48E4" };

  return (
    <>
      <div style={{display:"flex",gap:0,borderBottom:"2px solid var(--n200)",marginBottom:24}}>
        {["context","docs"].map(t=>(
          <button key={t} style={{...S.tab,...(llmTab===t?S.tabActive:{})}} onClick={()=>setLlmTab(t)}>{t==="context"?"Context Setting":"Document Management"}</button>
        ))}
      </div>

      {llmTab==="context" && (
        <div style={S.card}>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}>
            <div style={{width:36,height:36,borderRadius:8,background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center"}}>{I.layers}</div>
            <div><h3 style={{...T.h6,color:"var(--n1000)"}}>Konteks Bisnis Perusahaan</h3><p style={{...T.bs,color:"var(--n500)"}}>Informasi ini digunakan AI untuk memahami domain bisnis Anda</p></div>
          </div>
          <div style={{marginBottom:16}}>
            <label style={{...T.bs,fontWeight:600,color:"var(--n700)",display:"block",marginBottom:6}}>Konteks Bisnis</label>
            <textarea value={context} onChange={e=>setContext(e.target.value)} style={S.textarea} rows={7} placeholder="Tuliskan konteks bisnis perusahaan Anda..." />
            <span style={{...T.bs,color:"var(--n400)",marginTop:4,display:"block"}}>Tulis konteks bisnis secara detail agar AI memberikan rekomendasi yang lebih relevan</span>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <span style={{...T.bs,color:"var(--n400)"}}>Terakhir diperbarui: {new Date().toLocaleDateString("id-ID",{day:"2-digit",month:"long",year:"numeric"})}</span>
            <div style={{display:"flex",gap:12}}>
              <button style={{...S.btn,...S.btnSec,...S.btnMd}} onClick={()=>setShowPreview(!showPreview)}>{I.eye} Preview AI</button>
              <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={()=>showToast("Konteks berhasil disimpan")}>{I.save} Simpan Konteks</button>
            </div>
          </div>
          {showPreview && (
              <div style={{borderRadius:12,overflow:"hidden",border:"1px solid var(--b200)",marginTop:16}}>
                <div style={{background:"var(--n800)",padding:"14px 20px"}}>
                  <span style={{...T.rs,color:"#fff"}}>Preview Rekomendasi AI — Simulasi</span>
                </div>
                <div style={{background:"#fff",padding:"16px 20px",display:"flex",flexDirection:"column",gap:12}}>
                  {[
                    {title:"Dewatering proaktif",desc:"Pastikan semua pompa dewatering telah beroperasi. Curah hujan diprediksi 25mm di LMO - PIT OS."},
                    {title:"Transportasi & jalan tambang",desc:"Kurangi kecepatan hauling 50% dan aktifkan lampu hazard. Inspeksi hauling road untuk genangan."},
                    {title:"Keselamatan kerja (K3)",desc:"Hindari bekerja di ketinggian atau menggunakan peralatan listrik di area basah."},
                    {title:"Monitoring & Pengawasan",desc:"Pantau ketinggian air pit setiap jam dan pastikan water level gauge berfungsi dengan baik."},
                  ].map((r,i)=>(
                    <div key={i} style={{display:"flex",gap:12,alignItems:"flex-start"}}>
                      <div style={{width:26,height:26,borderRadius:"50%",background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:".75rem",fontWeight:700}}>{i+1}</div>
                      <div style={{...T.br,color:"var(--n700)",lineHeight:1.6}}><strong style={{color:"var(--n900)"}}>{r.title}:</strong> {r.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
          )}
        </div>
      )}

      {llmTab==="docs" && (
        <>
          <div style={{...S.card,marginBottom:16}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:8}}>
              <div><h3 style={{...T.h6,color:"var(--n1000)"}}>Upload Dokumen Knowledge</h3><p style={{...T.bs,color:"var(--n500)"}}>Upload dokumen untuk referensi AI</p></div>
              <div style={{display:"flex",gap:8}}>{["PDF","DOCX","XLS","CSV"].map(f=><span key={f} style={{...S.badge,...S.badgeNeutral}}>{f}</span>)}</div>
            </div>
            <div style={S.uploadArea} onClick={addDoc}>
              <div style={{width:48,height:48,borderRadius:"50%",background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center"}}>{I.upload}</div>
              <span style={{...T.rs,color:"var(--n900)"}}>Klik untuk upload file</span>
              <span style={{...T.bs,color:"var(--n500)"}}>Format: PDF, DOCX, XLS, CSV — Maks 20MB per file</span>
            </div>
          </div>
          <div style={S.card}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:16}}>
              <h3 style={{...T.h6,color:"var(--n1000)"}}>Dokumen Knowledge Base</h3>
              <span style={{...T.bs,color:"var(--n500)"}}>{docs.length} dokumen</span>
            </div>
            {docs.map(d=>(
              <div key={d.id} style={{...S.docItem,...(d.status==="failed"?{borderColor:"var(--r200)"}:{})}}>
                <div style={{...S.docIcon,background:extColor[d.ext]||"var(--n500)"}}>{d.ext.toUpperCase()}</div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{...T.rs,color:"var(--n900)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{d.name}</div>
                  <div style={{...T.bs,color:"var(--n500)",display:"flex",gap:12,marginTop:2,flexWrap:"wrap",alignItems:"center"}}>
                    <span>{d.size}</span><span>Diupload: {d.date}</span>
                    <Badge status={d.status} />
                  </div>
                  {d.status==="processing" && <div style={{height:4,background:"var(--n200)",borderRadius:2,marginTop:6,overflow:"hidden"}}><div style={{height:"100%",width:"65%",background:"var(--p)",borderRadius:2,animation:"pulse 1.5s ease-in-out infinite"}} /></div>}
                  {d.status==="failed" && <span style={{...T.bs,color:"var(--r500)",display:"block",marginTop:4}}>Gagal memproses: format file tidak valid</span>}
                </div>
                <div style={{display:"flex",gap:4,flexShrink:0}}>
                  {d.status==="ready" && <button style={S.iconBtn}>{I.eye}</button>}
                  {d.status==="failed" && <button style={{...S.iconBtn,color:"var(--o500)"}} onClick={()=>retryDoc(d.id)}>{I.retry}</button>}
                  <button style={{...S.iconBtn,color:"var(--r500)"}} onClick={()=>removeDoc(d.id)}>{I.trash}</button>
                </div>
              </div>
            ))}
            {docs.length===0 && <p style={{...T.br,color:"var(--n400)",textAlign:"center",padding:32}}>Belum ada dokumen. Upload dokumen pertama Anda di atas.</p>}
          </div>
        </>
      )}

      {dialog==="deleteDoc" && <ConfirmDialog title="Hapus Dokumen" msg="Dokumen akan dihapus permanen dan AI tidak akan menggunakan informasi ini lagi." onClose={()=>setDialog(null)} onConfirm={confirmDeleteDoc} />}
    </>
  );
}

/* ══════════════════════════════════════════════
   DASHBOARD PAGE
   ══════════════════════════════════════════════ */
function DashboardPage({ forecastData, setForecastData, locations, showToast, setPage }) {
  const [generating, setGenerating] = useState(false);
  const runForecast = () => { setGenerating(true); setTimeout(()=>{ setForecastData(genForecasts()); setGenerating(false); showToast("Forecast berhasil di-generate untuk semua model dan lokasi"); }, 2500); };
  const activeLocs = locations.filter(l=>l.active&&l.type==="main").length;
  const activeSubLocs = locations.filter(l=>l.active&&l.type==="sub").length;
  const totalForecasts = forecastData ? (forecastData.forecasts.monthly.length+forecastData.forecasts.weekly.length+forecastData.forecasts.daily.length) : 0;

  // Real dates for 7-day forecast
  const today = new Date();
  const dayLabels = Array.from({length:7},(_,i)=>{const d=new Date(today.getTime()+i*864e5);return{short:d.toLocaleDateString("id-ID",{weekday:"short"}),date:d.getDate(),month:MONTHS_L[d.getMonth()],full:d.toLocaleDateString("id-ID",{day:"numeric",month:"short"}),isToday:i===0}});

  return (
    <>
      <div style={S.pageHeader}><div><h2 style={{...T.h5,color:"var(--n1000)"}}>Dashboard</h2><p style={{...T.br,color:"var(--n500)"}}>Overview platform dan trigger forecast</p></div></div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:16,marginBottom:24}}>
        {[{label:"Main Locations",value:activeLocs,color:"var(--p)",icon:I.loc},{label:"Sub Locations",value:activeSubLocs,color:"var(--g500)",icon:I.loc},{label:"Active Models",value:MODEL_DEFS.length,color:"#7C48E4",icon:I.layers},{label:"Total Forecasts",value:totalForecasts,color:"var(--o500)",icon:I.chart}].map(s=>(
          <div key={s.label} style={{...S.card,display:"flex",alignItems:"center",gap:14}}>
            <div style={{width:44,height:44,borderRadius:10,background:s.color+"18",color:s.color,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{s.icon}</div>
            <div><div style={{...T.bs,color:"var(--n500)"}}>{s.label}</div><div style={{...T.h5,color:"var(--n1000)"}}>{s.value}</div></div>
          </div>
        ))}
      </div>
      {/* Forecast Engine Control */}
      <div style={{...S.card,marginBottom:24}}>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}>
          <div style={{width:40,height:40,borderRadius:10,background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center"}}>{I.sun}</div>
          <div style={{flex:1}}><h3 style={{...T.h6,color:"var(--n1000)"}}>AI Forecast Model Engine</h3><p style={{...T.bs,color:"var(--n500)"}}>Generate prediksi cuaca menggunakan multiple ML models</p></div>
          <button style={{...S.btn,...S.btnPrimary,...S.btnLg,...(generating?{opacity:.7,pointerEvents:"none"}:{})}} onClick={runForecast}>
            {generating ? <><span style={{display:"inline-block",width:18,height:18,border:"2px solid #fff",borderTopColor:"transparent",borderRadius:"50%",animation:"spin 1s linear infinite"}} /> Generating...</> : <>{I.sun} Generate Forecast</>}
          </button>
        </div>
        {forecastData && <div style={{...S.notif,background:"var(--g50)",color:"var(--g700)",borderColor:"var(--g200)",marginBottom:16}}>{I.info} <span>Forecast terakhir di-generate: <strong>{new Date(forecastData.generatedAt).toLocaleString("id-ID")}</strong></span></div>}
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12}}>
          {MODEL_DEFS.map(m=>(<div key={m.id} style={{padding:16,border:"1px solid var(--n200)",borderRadius:10,borderLeft:`4px solid ${m.color}`}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}><div style={{width:8,height:8,borderRadius:"50%",background:m.color}}/><span style={{...T.rs,color:"var(--n1000)"}}>{m.name}</span></div>
            <span style={{...T.bs,color:"var(--n500)",display:"block",marginBottom:8}}>{m.desc}</span>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{...S.badge,background:m.color+"18",color:m.color}}>Akurasi ~{m.acc}%</span>{forecastData&&forecastData.bestModels.daily===m.id&&<span style={{...S.badge,background:"var(--g50)",color:"var(--g700)"}}>Best</span>}</div>
          </div>))}
        </div>
      </div>
      {/* 7-Day Forecast with REAL dates */}
      {forecastData && (
        <div style={S.card}>
          <h3 style={{...T.h6,color:"var(--n1000)",marginBottom:16}}>Ringkasan Forecast Harian — 7 Hari ke Depan</h3>
          <div style={S.tableWrap}><table style={S.table}>
            <thead><tr><th style={S.th}>Site</th>{dayLabels.map((d,i)=><th key={i} style={{...S.th,...(d.isToday?{background:"var(--p-pale)",color:"var(--p)"}:{})}}>{d.short}, {d.full}</th>)}</tr></thead>
            <tbody>{SITES_LIST.map(([site])=>{const best=forecastData.bestModels.daily;const days=forecastData.forecasts.daily.filter(f=>f.site===site&&f.model===best&&f.day<7);return(
              <tr key={site} style={S.tr}><td style={{...S.td,fontWeight:600}}>{site}</td>{days.map((d,i)=>(<td key={i} style={{...S.td,textAlign:"center",...(i===0?{background:"var(--p-pale)"}:{})}}><div style={{fontWeight:600,color:d.rainfall>20?"var(--r500)":d.rainfall>0?"var(--b700)":"var(--n400)"}}>{d.rainfall>0?d.rainfall+"mm":"-"}</div>{d.duration>0&&<div style={{...T.bs,color:"var(--n400)"}}>{d.duration}h</div>}</td>))}</tr>
            )})}</tbody>
          </table></div>
          <div style={{display:"flex",justifyContent:"flex-end",marginTop:12}}><button style={{...S.btn,...S.btnSec,...S.btnMd}} onClick={()=>setPage("forecast")}>Lihat Detail Forecast →</button></div>
        </div>
      )}
      {!forecastData && <div style={{...S.card,textAlign:"center",padding:48}}><div style={{width:64,height:64,borderRadius:16,background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}>{I.sun}</div><h3 style={{...T.h6,color:"var(--n1000)",marginBottom:8}}>Belum Ada Forecast</h3><p style={{...T.br,color:"var(--n500)"}}>Klik "Generate Forecast" di atas untuk memulai.</p></div>}
    </>
  );
}

/* ══════════════════════════════════════════════
   FORECAST PAGE (MAP + TABLE VIEW) — Figma-accurate
   ══════════════════════════════════════════════ */
function ForecastPage({ forecastTab, setForecastTab, forecastData, setForecastData, locations, showToast, context }) {
  const [selSite, setSelSite] = useState("LMO");
  const [horizon, setHorizon] = useState("monthly");
  const [selModel, setSelModel] = useState("best");
  const [selYear, setSelYear] = useState(new Date().getFullYear());
  const [selMonth, setSelMonth] = useState(new Date().getMonth());
  const [generating, setGenerating] = useState(false);
  const [aiRec, setAiRec] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [mapSite, setMapSite] = useState(null);
  const [mapHorizon, setMapHorizon] = useState("daily");
  const [mapModel, setMapModel] = useState("best");
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const MONTH_NAMES_ID = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const DAY_NAMES = ["Min","Sen","Sel","Rab","Kam","Jum","Sab"];

  const runForecast = () => { setGenerating(true); setTimeout(()=>{ setForecastData(genForecasts()); setGenerating(false); showToast("Forecast berhasil di-generate"); }, 2000); };

  if (!forecastData) return (
    <div style={{...S.card,textAlign:"center",padding:48}}>
      <div style={{width:64,height:64,borderRadius:16,background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}>{I.sun}</div>
      <h3 style={{...T.h6,color:"var(--n1000)",marginBottom:8}}>Belum Ada Data Forecast</h3><p style={{...T.br,color:"var(--n500)",marginBottom:20}}>Generate forecast terlebih dahulu.</p>
      <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={runForecast}>{generating?<><span style={{display:"inline-block",width:16,height:16,border:"2px solid #fff",borderTopColor:"transparent",borderRadius:"50%",animation:"spin 1s linear infinite"}}/>Generating...</>:<>{I.sun} Generate Forecast</>}</button>
    </div>
  );

  const best = forecastData.bestModels[horizon];
  const modelId = selModel==="best" ? best : selModel;

  // ─── AI Recommendation ───
  const triggerAI = async () => {
    setAiLoading(true); setAiRec(null);
    const raw = forecastData.forecasts[horizon].filter(f=>f.site===selSite&&f.model===modelId).slice(0,horizon==="daily"?7:horizon==="weekly"?4:3);
    const siteData = raw.map(d=>({periode:d.period,curah_hujan_mm:d.rainfall,durasi_jam:d.duration,frekuensi:d.frequency}));
    try {
      // Try Netlify function first (deployed site) — has web search + secure API key
      const resp = await fetch("/api/ai-analyze", {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ context, siteData, site: selSite, horizon }),
      });
      if (!resp.ok) throw new Error("fn-" + resp.status);
      const data = await resp.json();
      if (data.error) throw new Error(data.error);
      setAiRec(Array.isArray(data.recommendations) ? data.recommendations : [{title:"Analisis AI",desc:JSON.stringify(data.recommendations)}]);
    } catch(fnErr) {
      // Fallback: direct API (works in Claude artifact only)
      try {
        const prompt = `Kamu adalah AI weather advisor tambang batubara open pit Kalimantan. Berikan 4-5 rekomendasi operasional site ${selSite}.\nData: ${JSON.stringify(siteData)}\nKonteks: ${context}\nBalas HANYA JSON array: [{"title":"...","desc":"..."}]`;
        const r2 = await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1000,messages:[{role:"user",content:prompt}]})});
        const d2 = await r2.json(); const txt = d2.content?.find(c=>c.type==="text")?.text||"[]";
        try { setAiRec(JSON.parse(txt.replace(/```json|```/g,"").trim())); } catch { setAiRec([{title:"Analisis AI",desc:txt}]); }
      } catch { setAiRec([{title:"API belum dikonfigurasi",desc:"Set ANTHROPIC_API_KEY di Netlify: Site Settings → Environment Variables → tambah ANTHROPIC_API_KEY dengan API key dari console.anthropic.com."}]); }
    }
    setAiLoading(false);
  };

  // ─── Leaflet Map ───
  useEffect(() => {
    if (forecastTab !== "map" || !mapRef.current || !forecastData) return;
    const L = window.L;
    if (!L) return;

    // Destroy previous instance
    if (mapInstanceRef.current) { mapInstanceRef.current.remove(); mapInstanceRef.current = null; }

    const map = L.map(mapRef.current, { zoomControl: true }).setView([2.10, 117.43], 11);
    mapInstanceRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/">OSM</a>',
      maxZoom: 18,
    }).addTo(map);

    // Concession boundary (approximate polygon)
    L.polygon([
      [2.25, 117.28], [2.25, 117.52], [2.22, 117.55], [2.18, 117.60],
      [2.12, 117.62], [2.05, 117.58], [1.96, 117.50], [1.94, 117.38],
      [1.96, 117.30], [2.02, 117.26], [2.10, 117.25], [2.20, 117.27],
    ], { color: "#c47040", weight: 2, dashArray: "8,4", fillColor: "#c47040", fillOpacity: 0.04 }).addTo(map)
      .bindTooltip("Area Konsesi PT Berau Coal — 118.400 Ha", { sticky: true });

    // Head Office marker
    L.marker([2.152, 117.482], {
      icon: L.divIcon({ className: "", html: '<div style="background:#333;color:#fff;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3)">🏢 Head Office</div>', iconAnchor: [50, 10] })
    }).addTo(map);

    // Site markers
    SITES_LIST.forEach(([site, pit]) => {
      const loc = locations.find(l => l.name === site && l.type === "main");
      if (!loc || !loc.active) return;
      const fc = forecastData.forecasts.daily.find(f => f.site === site && f.model === modelId && f.day === 0);
      const rf = fc?.rainfall || 0;
      const color = rf > 20 ? "#D92222" : rf > 5 ? "#E5AC00" : rf > 0 ? "#006CEB" : "#159367";
      const status = rf > 20 ? "Bahaya" : rf > 5 ? "Waspada" : rf > 0 ? "Normal" : "Cerah";

      const marker = L.circleMarker([loc.lat, loc.lng], {
        radius: 12, fillColor: color, color: "#fff", weight: 3, fillOpacity: 0.9,
      }).addTo(map);

      marker.bindTooltip(
        `<div style="font-family:Inter,sans-serif"><b>${site} — ${pit}</b><br/>Rainfall: ${rf > 0 ? rf + "mm" : "Cerah"}<br/>Status: <span style="color:${color};font-weight:700">${status}</span></div>`,
        { direction: "top", offset: [0, -10] }
      );

      marker.on("click", () => setMapSite(mapSite === site ? null : site));

      // Site label
      L.marker([loc.lat, loc.lng], {
        icon: L.divIcon({ className: "", html: `<div style="background:#fff;color:#1a1a1a;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.2);border-left:3px solid ${color}">${site}</div>`, iconAnchor: [-16, 10] })
      }).addTo(map);
    });

    setTimeout(() => map.invalidateSize(), 100);

    return () => { if (mapInstanceRef.current) { mapInstanceRef.current.remove(); mapInstanceRef.current = null; } };
  }, [forecastTab, forecastData, modelId, locations, mapSite]);

  // ─── Table data helpers ───
  const getMonthlyData = () => forecastData.forecasts.monthly.filter(f=>f.site===selSite&&f.model===modelId&&f.yr===selYear);
  const getWeeklyData = () => forecastData.forecasts.weekly.filter(f=>f.site===selSite&&f.model===modelId);
  const getDailyData = () => forecastData.forecasts.daily.filter(f=>f.site===selSite&&f.model===modelId);

  const curMonth = new Date().getMonth();
  const curWeek = Math.floor((new Date().getDate()-1)/7);

  return (
    <>
      {/* Header */}
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20}}>
        <div><h2 style={{...T.h5,color:"var(--n1000)"}}>Forecast</h2><p style={{...T.bs,color:"var(--n500)"}}>Terakhir diperbaharui {new Date(forecastData.generatedAt).toLocaleString("id-ID",{weekday:"short",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}</p></div>
      </div>

      {/* Site tabs */}
      <div style={{display:"flex",gap:0,borderBottom:"2px solid var(--n200)",marginBottom:20}}>
        {SITES_LIST.map(([site])=>(
          <button key={site} style={{...S.tab,...(selSite===site?S.tabActive:{})}} onClick={()=>{setSelSite(site);setAiRec(null)}}>{site}</button>
        ))}
      </div>

      {/* View toggle + Horizon filters */}
      <div style={{display:"flex",gap:12,marginBottom:16,flexWrap:"wrap",alignItems:"center"}}>
        <div style={{display:"flex",gap:4,background:"var(--n50)",borderRadius:8,padding:2}}>
          {[{id:"map",label:"Map View"},{id:"table",label:"Table View"}].map(v=>(
            <button key={v.id} style={{...S.btn,height:36,padding:"0 16px",fontSize:".875rem",fontWeight:600,borderRadius:6,...(forecastTab===v.id?{background:"#fff",color:"var(--p)",boxShadow:"0 1px 3px rgba(0,0,0,.1)"}:{background:"transparent",color:"var(--n500)"})}} onClick={()=>setForecastTab(v.id)}>{v.label}</button>
          ))}
        </div>
        <select style={{...S.selectTrigger,height:36,fontSize:".8125rem",padding:"0 10px",minWidth:80,borderRadius:8}} value={selYear} onChange={e=>setSelYear(+e.target.value)}>
          {[2024,2025,2026].map(y=><option key={y} value={y}>{y}</option>)}
        </select>
        {forecastTab==="table" && <>
          <div style={{display:"flex",gap:6,marginLeft:"auto"}}>
            {["monthly","weekly","daily"].map(h=>(
              <span key={h} style={{...S.chip,...(horizon===h?S.chipActive:{})}} onClick={()=>{setHorizon(h);setAiRec(null)}}>{h==="monthly"?"Bulanan":h==="weekly"?"Mingguan":"Harian"}</span>
            ))}
          </div>
          {horizon!=="monthly" && <HzSelect label="" value={String(selMonth)} options={MONTH_NAMES_ID.map((m,i)=>({value:String(i),label:m}))} onChange={v=>setSelMonth(parseInt(v))} />}
          <HzSelect label="" value={selModel} options={[{value:"best",label:"Best Result"}, ...MODEL_DEFS.map(m=>({value:m.id,label:m.name}))]} onChange={v=>{setSelModel(v);setAiRec(null)}} />
        </>}
      </div>

      {/* ═══ MAP VIEW ═══ */}
      {forecastTab==="map" && (<>
        <div style={{display:"flex",gap:16,height:480}}>
          {/* Left panel — location list */}
          <div style={{width:300,flexShrink:0,background:"#fff",border:"1px solid var(--n200)",borderRadius:12,display:"flex",flexDirection:"column",overflow:"hidden"}}>
            <div style={{padding:"12px 16px",borderBottom:"1px solid var(--n100)"}}><span style={{...T.rs,color:"var(--n1000)"}}>Lokasi ({SITES_LIST.length} site)</span></div>
            <div style={{flex:1,overflowY:"auto"}}>
              {SITES_LIST.map(([site,pit])=>{
                const fc = forecastData.forecasts.daily.find(f=>f.site===site&&f.model===modelId&&f.day===0);
                const rf = fc?.rainfall||0;
                const status = rf>20?"Bahaya":rf>5?"Waspada":rf>0?"Normal":"Cerah";
                const sColor = rf>20?"var(--r500)":rf>5?"var(--o500)":"var(--g500)";
                const sBg = rf>20?"var(--r50)":rf>5?"var(--y50)":"var(--g50)";
                return (
                  <div key={site} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 16px",cursor:"pointer",borderBottom:"1px solid var(--n50)",background:mapSite===site?"var(--p-pale)":"transparent"}} onClick={()=>setMapSite(mapSite===site?null:site)}>
                    <div style={{width:32,height:32,borderRadius:8,background:mapSite===site?"var(--p-pale)":sBg,color:mapSite===site?"var(--p)":sColor,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{I.loc}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{...T.rs,color:"var(--n1000)"}}>{site} - {pit}</div>
                      <div style={{...T.bs,color:"var(--n500)"}}>{rf>0?`Hujan ${rf}mm`:"Cerah"}</div>
                    </div>
                    <span style={{...S.badge,background:sBg,color:sColor,fontSize:".65rem"}}>{status}</span>
                  </div>
                );
              })}
            </div>
          </div>
          {/* Leaflet Map */}
          <div style={{flex:1,borderRadius:12,overflow:"hidden",border:"1px solid var(--n200)"}}>
            <div ref={mapRef} style={{width:"100%",height:"100%"}} />
          </div>
        </div>

        {/* ═══ MAP DETAIL PANEL — appears when site clicked ═══ */}
        {mapSite && (()=>{
          const mapModelId = mapModel==="best" ? forecastData.bestModels[mapHorizon] : mapModel;
          const pit = SITES_LIST.find(s=>s[0]===mapSite)?.[1]||"";
          const mData = forecastData.forecasts.monthly.filter(f=>f.site===mapSite&&f.model===mapModelId&&f.yr===selYear);
          const wData = forecastData.forecasts.weekly.filter(f=>f.site===mapSite&&f.model===mapModelId);
          const dData = forecastData.forecasts.daily.filter(f=>f.site===mapSite&&f.model===mapModelId);
          const curMo = new Date().getMonth();
          return (
            <div style={{...S.card,marginTop:16,padding:0,overflow:"hidden"}}>
              {/* Panel header */}
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 20px",borderBottom:"1px solid var(--n100)",background:"var(--n50)"}}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <div style={{width:32,height:32,borderRadius:8,background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center"}}>{I.loc}</div>
                  <div><span style={{...T.rs,color:"var(--n1000)"}}>{mapSite} — {pit}</span><span style={{...T.bs,color:"var(--n500)",display:"block"}}>Detail forecast untuk lokasi ini</span></div>
                </div>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  {["daily","weekly","monthly"].map(h=>(
                    <span key={h} style={{...S.chip,height:30,fontSize:".75rem",...(mapHorizon===h?S.chipActive:{})}} onClick={()=>setMapHorizon(h)}>{h==="daily"?"Harian":h==="weekly"?"Mingguan":"Bulanan"}</span>
                  ))}
                  <select style={{...S.selectTrigger,height:30,fontSize:".75rem",padding:"0 8px",minWidth:110,borderRadius:6}} value={mapModel} onChange={e=>setMapModel(e.target.value)}>
                    <option value="best">Best Result</option>
                    {MODEL_DEFS.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <button style={{...S.iconBtn,color:"var(--n500)"}} onClick={()=>setMapSite(null)}>{I.x}</button>
                </div>
              </div>
              {/* Compact table */}
              <div style={{overflowX:"auto"}}>
                <table style={{...S.table,fontSize:".8125rem"}}>
                  {mapHorizon==="monthly" && <>
                    <thead><tr>
                      <th style={{...S.th,fontSize:".7rem"}}>Bulan</th>
                      <th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>CH (mm)</th><th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>CH Maks</th>
                      <th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>Frekuensi</th><th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>Frek Maks</th>
                      <th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>Durasi (jam)</th><th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>Dur Maks</th>
                    </tr></thead>
                    <tbody>{mData.map((f,i)=>{
                      const isCur = f.mi===curMo&&f.yr===new Date().getFullYear();
                      return <tr key={i} style={{...S.tr,...(isCur?{background:"var(--p-pale)"}:{})}}>
                        <td style={{...S.td,fontWeight:600,padding:"8px 12px",borderLeft:isCur?"3px solid var(--p)":"3px solid transparent"}}>{MONTH_NAMES_ID[f.mi]}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.rainfall.toFixed(1)}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.rfMax.toFixed(1)}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.frequency}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.freqMax}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.duration.toFixed(1)}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.durMax.toFixed(1)}</td>
                      </tr>;
                    })}</tbody>
                  </>}
                  {mapHorizon==="weekly" && <>
                    <thead><tr>
                      <th style={{...S.th,fontSize:".7rem"}}>Mg</th><th style={{...S.th,fontSize:".7rem"}}>Mulai</th><th style={{...S.th,fontSize:".7rem"}}>Selesai</th>
                      <th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>CH (mm)</th><th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>CH Maks</th>
                      <th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>Frekuensi</th><th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>Durasi</th>
                    </tr></thead>
                    <tbody>{wData.map((f,i)=>{
                      const now=new Date(),ws=new Date(now.getTime()+f.week*7*864e5),we=new Date(ws.getTime()+6*864e5);
                      const dn=["Min","Sen","Sel","Rab","Kam","Jum","Sab"];
                      const fmt=d=>`${dn[d.getDay()]}, ${d.getDate()} ${MONTHS_L[d.getMonth()]}`;
                      const isCur=f.week===0;
                      return <tr key={i} style={{...S.tr,...(isCur?{background:"var(--p-pale)"}:{})}}>
                        <td style={{...S.td,fontWeight:600,padding:"8px 12px",borderLeft:isCur?"3px solid var(--p)":"3px solid transparent"}}>{i+1}</td>
                        <td style={{...S.td,padding:"8px 12px",fontSize:".75rem",whiteSpace:"nowrap"}}>{fmt(ws)}</td>
                        <td style={{...S.td,padding:"8px 12px",fontSize:".75rem",whiteSpace:"nowrap"}}>{fmt(we)}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.rainfall.toFixed(1)}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.rfMax.toFixed(1)}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.frequency}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.duration.toFixed(1)}</td>
                      </tr>;
                    })}</tbody>
                  </>}
                  {mapHorizon==="daily" && <>
                    <thead><tr>
                      <th style={{...S.th,fontSize:".7rem"}}>Tanggal</th>
                      <th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>CH (mm)</th>
                      <th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>Durasi (jam)</th>
                      <th style={{...S.th,fontSize:".7rem",textAlign:"right"}}>Frekuensi</th>
                      <th style={{...S.th,fontSize:".7rem"}}>Kondisi</th>
                    </tr></thead>
                    <tbody>{dData.map((f,i)=>{
                      const isCur=f.day===0;
                      const cond=f.rainfall>20?"Hujan Lebat":f.rainfall>5?"Hujan Sedang":f.rainfall>0?"Hujan Ringan":"Cerah";
                      const cc=f.rainfall>20?"var(--r500)":f.rainfall>5?"var(--o500)":f.rainfall>0?"var(--b500)":"var(--g500)";
                      return <tr key={i} style={{...S.tr,...(isCur?{background:"var(--p-pale)"}:{})}}>
                        <td style={{...S.td,fontWeight:600,padding:"8px 12px",borderLeft:isCur?"3px solid var(--p)":"3px solid transparent"}}>{f.period}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px",fontWeight:f.rainfall>20?700:400,color:f.rainfall>20?"var(--r500)":"inherit"}}>{f.rainfall>0?f.rainfall.toFixed(1):"-"}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.duration>0?f.duration.toFixed(1):"-"}</td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",padding:"8px 12px"}}>{f.frequency>0?f.frequency:"-"}</td>
                        <td style={{...S.td,padding:"8px 12px"}}><span style={{...S.badge,background:cc+"18",color:cc,fontSize:".65rem"}}>{cond}</span></td>
                      </tr>;
                    })}</tbody>
                  </>}
                </table>
              </div>
              <div style={{padding:"8px 16px",borderTop:"1px solid var(--n100)"}}>
                <span style={{...T.bs,color:"var(--n400)"}}>Model: {mapModel==="best"?"Best Result ("+MODEL_DEFS.find(m=>m.id===(forecastData.bestModels[mapHorizon]))?.name+")":MODEL_DEFS.find(m=>m.id===mapModel)?.name}</span>
              </div>
            </div>
          );
        })()}
      </>)}

      {/* ═══ TABLE VIEW ═══ */}
      {forecastTab==="table" && (
        <div style={S.card}>
          {/* Legend */}
          <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:16}}>
            <span style={{...T.bs,color:"var(--n500)",display:"flex",alignItems:"center",gap:4}}><span style={{width:12,height:12,borderRadius:2,background:"var(--p-pale)",border:"1px solid var(--p-soft)"}} /> Periode sekarang</span>
            <span style={{...T.bs,color:"var(--n500)",display:"flex",alignItems:"center",gap:4}}><span style={{width:12,height:12,borderRadius:2,background:"var(--n50)",border:"1px solid var(--n200)"}} /> Periode lainnya</span>
          </div>

          <div style={S.tableWrap}><table style={S.table}>
            {/* ── MONTHLY ── */}
            {horizon==="monthly" && <>
              <thead><tr>
                <th style={S.th}>Bulan</th>
                <th style={S.th}>Curah Hujan (mm)</th><th style={S.th}>Curah Hujan Maks. (mm)</th>
                <th style={S.th}>Frekuensi Hujan</th><th style={S.th}>Frekuensi Hujan Maks.</th>
                <th style={S.th}>Durasi Hujan (jam)</th><th style={S.th}>Durasi Hujan Maks. (jam)</th>
              </tr></thead>
              <tbody>{getMonthlyData().map((f,i)=>{
                const isCurrent = f.mi===curMonth && f.yr===new Date().getFullYear();
                return(
                  <tr key={i} style={{...S.tr,...(isCurrent?{background:"var(--p-pale)"}:{})}}>
                    <td style={{...S.td,fontWeight:600,...(isCurrent?{color:"var(--p)",borderLeft:"3px solid var(--p)"}:{})}}>{MONTH_NAMES_ID[f.mi]}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.rainfall.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.rfMax.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.frequency.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.freqMax.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.duration.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.durMax.toFixed(2)}</td>
                  </tr>
                );
              })}</tbody>
            </>}

            {/* ── WEEKLY ── */}
            {horizon==="weekly" && <>
              <thead><tr>
                <th style={S.th}>Minggu</th><th style={S.th}>Tanggal Mulai</th><th style={S.th}>Tanggal Selesai</th>
                <th style={S.th}>Curah Hujan (mm)</th><th style={S.th}>Curah Hujan Maks. (mm)</th>
                <th style={S.th}>Frekuensi Hujan</th><th style={S.th}>Frekuensi Maks.</th>
                <th style={S.th}>Durasi Hujan (jam)</th><th style={S.th}>Durasi Maks. (jam)</th>
              </tr></thead>
              <tbody>{getWeeklyData().map((f,i)=>{
                const startDt = new Date(new Date().getTime()+f.week*7*864e5);
                const endDt = new Date(startDt.getTime()+6*864e5);
                const fmtDt = (d)=>`${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTHS_L[d.getMonth()]}`;
                const isCurrent = f.week===0;
                return(
                  <tr key={i} style={{...S.tr,...(isCurrent?{background:"var(--p-pale)"}:{})}}>
                    <td style={{...S.td,fontWeight:600,...(isCurrent?{color:"var(--p)",borderLeft:"3px solid var(--p)"}:{})}}>{f.week+1}</td>
                    <td style={{...S.td,fontSize:".8125rem"}}>{fmtDt(startDt)}</td>
                    <td style={{...S.td,fontSize:".8125rem"}}>{fmtDt(endDt)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.rainfall.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.rfMax.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.frequency.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.freqMax.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.duration.toFixed(2)}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.durMax.toFixed(2)}</td>
                  </tr>
                );
              })}</tbody>
            </>}

            {/* ── DAILY ── */}
            {horizon==="daily" && <>
              <thead><tr>
                <th style={S.th}>Tanggal</th><th style={S.th}>Hari</th>
                <th style={S.th}>Curah Hujan (mm)</th><th style={S.th}>Durasi Hujan (jam)</th><th style={S.th}>Frekuensi</th>
              </tr></thead>
              <tbody>{getDailyData().map((f,i)=>{
                const dt = new Date(f.date);
                const isToday = f.day===0;
                return(
                  <tr key={i} style={{...S.tr,...(isToday?{background:"var(--p-pale)"}:{})}}>
                    <td style={{...S.td,fontWeight:600,fontFamily:"monospace",...(isToday?{color:"var(--p)",borderLeft:"3px solid var(--p)"}:{})}}>{f.period}</td>
                    <td style={{...S.td}}>{DAY_NAMES[dt.getDay()]}</td>
                    <td style={{...S.td,fontFamily:"monospace",fontWeight:600,color:f.rainfall>20?"var(--r500)":f.rainfall>5?"var(--o500)":"var(--n900)"}}>{f.rainfall>0?f.rainfall.toFixed(1):"-"}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.duration>0?f.duration.toFixed(1):"-"}</td>
                    <td style={{...S.td,fontFamily:"monospace"}}>{f.frequency>0?f.frequency:"-"}</td>
                  </tr>
                );
              })}</tbody>
            </>}
          </table></div>
          <div style={S.pagination}><span style={{...T.bs,color:"var(--n500)"}}>Model: {selModel==="best"?"Best Result ("+MODEL_DEFS.find(m=>m.id===best)?.name+")":MODEL_DEFS.find(m=>m.id===selModel)?.name} — Site: {selSite}</span></div>
        </div>
      )}

      {/* ═══ AI RECOMMENDATION ═══ */}
      {(()=>{
        const todayFc = forecastData.forecasts.daily.find(f=>f.site===selSite&&f.model===modelId&&f.day===0);
        const rf = todayFc?.rainfall||0, dur = todayFc?.duration||0;
        const defaultRecos = [];
        if(rf>20) {
          defaultRecos.push({title:"Dewatering proaktif",desc:"Pastikan semua pompa dewatering telah beroperasi. Kapasitas sump harus mampu menangani debit hujan "+rf+"mm + groundwater seepage."});
          defaultRecos.push({title:"Transportasi & jalan tambang",desc:"STOP hauling — curah hujan diprediksi "+rf+"mm (>20mm). Semua unit HD di-parking di area aman dengan handbrake aktif."});
          defaultRecos.push({title:"Keselamatan kerja (K3)",desc:"Hindari bekerja di ketinggian atau menggunakan peralatan listrik di area basah. Evakuasi personil dari pit jika hujan berlanjut >50mm."});
          defaultRecos.push({title:"Monitoring & Pengawasan",desc:"Pantau ketinggian air pit setiap 30 menit dan pastikan water level gauge berfungsi dengan baik."});
        } else if(rf>5) {
          defaultRecos.push({title:"Kurangi kecepatan hauling 50%",desc:"Curah hujan diprediksi "+rf+"mm. Aktifkan lampu hazard pada semua dump truck, kurangi kecepatan di hauling road dan area turning."});
          defaultRecos.push({title:"Inspeksi jalan tambang",desc:"Periksa hauling road untuk deteksi genangan, crack, atau potensi subsidence. Pasang rambu peringatan di area licin."});
          defaultRecos.push({title:"Dewatering standby",desc:"Aktifkan pompa dewatering cadangan dan pastikan drainage channel bersih dari sedimen. Monitor settling pond."});
          defaultRecos.push({title:"Cek stabilitas lereng pit",desc:"Perhatikan tanda-tanda retakan pada high wall dan low wall. Waspadai potensi longsor material basah, terutama di area dengan slope >30°."});
        } else if(rf>0) {
          defaultRecos.push({title:"Operasional normal dengan monitoring",desc:"Curah hujan diprediksi ringan ("+rf+"mm). Operasional hauling berjalan normal. Tetap monitor kondisi jalan setiap 2 jam."});
          defaultRecos.push({title:"Periksa drainage rutin",desc:"Pastikan open channel dan settling pond dalam kondisi baik untuk antisipasi hujan susulan."});
          defaultRecos.push({title:"Produksi target",desc:"Dengan cuaca ringan, targetkan produksi normal 50.000 ton/hari. Optimalkan cycle time hauling."});
        } else {
          defaultRecos.push({title:"Operasional penuh — cuaca cerah",desc:"Tidak ada prediksi hujan. Maksimalkan produksi untuk mengejar target 50.000 ton/hari. Manfaatkan kondisi jalan kering."});
          defaultRecos.push({title:"Maintenance preventif",desc:"Gunakan waktu cerah untuk perawatan pompa dewatering, pembersihan sump, dan inspeksi settling pond."});
          defaultRecos.push({title:"Persiapan antisipasi hujan",desc:"Cek forecast minggu depan dan siapkan contingency plan jika ada prediksi hujan besar."});
        }
        if(dur>6) defaultRecos.push({title:"Evaluasi drainage pit",desc:`Durasi hujan diprediksi ${dur.toFixed(1)} jam (>6 jam). Evaluasi kapasitas sump dan aktifkan semua pompa cadangan.`});

        const now = new Date();
        const periodLabel = horizon==="monthly"
          ? `${MONTH_NAMES_ID[now.getMonth()]} ${now.getFullYear()}`
          : horizon==="weekly"
            ? `Minggu ke-${Math.ceil(now.getDate()/7)}, ${MONTH_NAMES_ID[now.getMonth()]} ${now.getFullYear()}`
            : `${now.getDate()} ${MONTH_NAMES_ID[now.getMonth()]} ${now.getFullYear()}`;

        // Which points to show: AI result replaces default
        const displayRecos = Array.isArray(aiRec) ? aiRec : defaultRecos;
        const isAiResult = Array.isArray(aiRec);

        return (
          <div style={{marginTop:20,borderRadius:12,overflow:"hidden",border:"1px solid var(--n200)"}}>
            {/* Dark header */}
            <div style={{background:"var(--n800)",padding:"14px 24px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
              <div>
                <h4 style={{...T.rs,color:"#fff",margin:0}}>Rekomendasi operasional — {periodLabel}</h4>
                <span style={{...T.bs,color:"rgba(255,255,255,.6)"}}>{selSite} • {rf>0?`Prediksi ${rf}mm`:"Cerah"} • Model: {selModel==="best"?"Best Result":MODEL_DEFS.find(m=>m.id===selModel)?.name}</span>
              </div>
              <button style={{...S.btn,height:36,padding:"0 16px",fontSize:".8125rem",fontWeight:600,borderRadius:8,background:isAiResult?"rgba(255,255,255,.08)":"rgba(255,255,255,.15)",color:"#fff",border:"1px solid rgba(255,255,255,.25)",flexShrink:0,...(aiLoading?{opacity:.7,pointerEvents:"none"}:{})}} onClick={triggerAI}>
                {aiLoading?<><span style={{display:"inline-block",width:14,height:14,border:"2px solid #fff",borderTopColor:"transparent",borderRadius:"50%",animation:"spin 1s linear infinite"}}/>Memproses...</>:isAiResult?<>{I.retry} Regenerate AI</>:<>{I.layers} Generate Analisis AI</>}
              </button>
            </div>

            {/* Body */}
            <div style={{background:"#fff",padding:"20px 24px"}}>
              {/* Loading state — skeleton replacing points */}
              {aiLoading && (
                <div style={{display:"flex",flexDirection:"column",gap:16}}>
                  {[0,1,2,3].map(i=>(
                    <div key={i} style={{display:"flex",gap:14,alignItems:"flex-start",animation:"pulse 1.5s ease-in-out infinite"}}>
                      <div style={{width:28,height:28,borderRadius:"50%",background:"var(--n200)",flexShrink:0}} />
                      <div style={{flex:1,display:"flex",flexDirection:"column",gap:6}}>
                        <div style={{height:14,width:`${50+i*10}%`,background:"var(--n200)",borderRadius:4}} />
                        <div style={{height:12,width:"90%",background:"var(--n100)",borderRadius:4}} />
                      </div>
                    </div>
                  ))}
                  <div style={{display:"flex",gap:10,alignItems:"center",paddingTop:4}}>
                    <span style={{display:"inline-block",width:18,height:18,border:"2px solid var(--p)",borderTopColor:"transparent",borderRadius:"50%",animation:"spin 1s linear infinite"}} />
                    <span style={{...T.bs,color:"var(--n500)"}}>Menganalisis data forecast dengan AI...</span>
                  </div>
                </div>
              )}

              {/* Points — default or AI result */}
              {!aiLoading && (
                <div style={{display:"flex",flexDirection:"column",gap:14}}>
                  {isAiResult && (
                    <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:2}}>
                      <span style={{...S.badge,background:"var(--g50)",color:"var(--g700)",fontSize:".65rem"}}>AI Generated</span>
                      <span style={{...T.bs,color:"var(--n400)"}}>Analisis kontekstual berdasarkan data forecast & knowledge base</span>
                    </div>
                  )}
                  {displayRecos.map((r,i)=>(
                    <div key={i} style={{display:"flex",gap:14,alignItems:"flex-start"}}>
                      <div style={{width:28,height:28,borderRadius:"50%",background:isAiResult?"var(--g50)":"var(--p-pale)",color:isAiResult?"var(--g700)":"var(--p)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:".8125rem",fontWeight:700}}>{i+1}</div>
                      <div style={{...T.br,color:"var(--n700)",lineHeight:1.7}}>
                        <strong style={{color:"var(--n900)"}}>{r.title}:</strong> {r.desc}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </>
  );
}

/* ══════════════════════════════════════════════
   MONITORING & EVALUASI PAGE
   ══════════════════════════════════════════════ */
function MonitoringPage({ monitorTab, setMonitorTab, forecastData }) {
  const [mSite, setMSite] = useState("LMO");
  const [mHorizon, setMHorizon] = useState("monthly");
  const [mParam, setMParam] = useState("rainfall");
  const [mYear, setMYear] = useState(new Date().getFullYear());
  const [show3rd, setShow3rd] = useState(false);
  const [distMonth, setDistMonth] = useState(new Date().getMonth()>0?new Date().getMonth()-1:0);
  const [distYear, setDistYear] = useState(new Date().getFullYear());

  const MONTH_NAMES_ID = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const PARAM_OPTS = [{value:"rainfall",label:"Curah Hujan (mm)"},{value:"duration",label:"Durasi Hujan (jam)"},{value:"frequency",label:"Frekuensi Hujan (kali)"}];

  const now = new Date(), curYear = now.getFullYear(), curMonth = now.getMonth();

  // Generate simulated "actual" data based on forecasts + noise
  const rng = (s) => { s=Math.sin(s+1)*43758.5453; return s-Math.floor(s); };
  const genActual = (pred, seed) => Math.max(0, pred * (0.7 + rng(seed) * 0.6));

  // Check if a month is in the past (has actual data available)
  const hasPastData = (yr, mi) => (yr < curYear) || (yr === curYear && mi < curMonth);

  // Chart data — filtered by year, actual only for past months
  const getChartData = () => {
    if (!forecastData) return [];
    const best = forecastData.bestModels[mHorizon];
    let fcData;
    if (mHorizon === "monthly") {
      fcData = forecastData.forecasts.monthly.filter(f=>f.site===mSite&&f.model===best&&f.yr===mYear);
    } else {
      fcData = forecastData.forecasts[mHorizon].filter(f=>f.site===mSite&&f.model===best);
    }
    return fcData.map((f,i) => {
      const pred = f[mParam];
      const isPast = mHorizon==="monthly" ? hasPastData(f.yr, f.mi) : (mHorizon==="weekly" ? f.week < 0 : f.day < 0);
      const actual = isPast ? genActual(pred, i*7+mParam.length+mSite.length+mYear) : null;
      const thirdParty = isPast ? genActual(pred, i*13+3+mYear) * (0.85 + rng(i*5)*0.3) : null;
      return {
        period: mHorizon==="monthly" ? MONTH_NAMES_ID[f.mi]?.slice(0,3) : f.period,
        prediksi: +pred.toFixed(1),
        aktual: actual !== null ? +actual.toFixed(1) : null,
        thirdParty: thirdParty !== null ? +thirdParty.toFixed(1) : null,
      };
    });
  };

  // Accuracy metrics — only on rows that have actual data
  const calcAccuracy = (data, predKey, actKey) => {
    const valid = data.filter(d => d[actKey] !== null && d[actKey] !== undefined);
    if (valid.length === 0) return { mae: 0, rmse: 0, accuracy: 0, count: 0 };
    const errors = valid.map(d => Math.abs(d[predKey] - d[actKey]));
    const mae = errors.reduce((s,e)=>s+e,0)/errors.length;
    const rmse = Math.sqrt(errors.map(e=>e*e).reduce((s,e)=>s+e,0)/errors.length);
    const meanActual = valid.reduce((s,d)=>s+d[actKey],0)/valid.length || 1;
    const accuracy = Math.max(0, Math.min(100, 100 - (mae / meanActual * 100)));
    return { mae: +mae.toFixed(2), rmse: +rmse.toFixed(2), accuracy: +accuracy.toFixed(1), count: valid.length };
  };

  const chartData = getChartData();
  const aiMetrics = calcAccuracy(chartData, "prediksi", "aktual");
  const tpMetrics = calcAccuracy(chartData, "thirdParty", "aktual");
  const accColor = (v) => v>=85?"var(--g500)":v>=70?"var(--y500)":"var(--r500)";
  const accBg = (v) => v>=85?"var(--g50)":v>=70?"var(--y50)":"var(--r50)";

  // Distribusi Mingguan data
  const getDistData = () => {
    if (!forecastData) return [];
    const best = forecastData.bestModels.monthly;
    return SITES_LIST.map(([site,pit],si)=>{
      const monthlyFc = forecastData.forecasts.monthly.find(f=>f.site===site&&f.model===best&&f.mi===distMonth&&f.yr===distYear);
      const predBulanan = monthlyFc?.rainfall || 0;
      const daysInMonth = new Date(distYear, distMonth+1, 0).getDate();
      const weeksCount = Math.ceil(daysInMonth / 7);
      const weeks = [];
      let totalAktual = 0;
      for (let w=0; w<weeksCount; w++) {
        const actual = genActual(predBulanan/weeksCount, si*10+w*3+distMonth);
        const pct = predBulanan > 0 ? (actual / predBulanan * 100) : 0;
        weeks.push({ actual: +actual.toFixed(1), pct: +pct.toFixed(1) });
        totalAktual += actual;
      }
      return { site, pit, predBulanan: +predBulanan.toFixed(1), weeks, totalAktual: +totalAktual.toFixed(1), totalPct: predBulanan>0?+(totalAktual/predBulanan*100).toFixed(1):0 };
    });
  };
  const distData = getDistData();
  const pctColor = (v) => v>=15&&v<=35?"var(--g700)":v>=10&&v<=45?"var(--y700)":"var(--r700)";
  const pctBg = (v) => v>=15&&v<=35?"var(--g50)":v>=10&&v<=45?"var(--y50)":"var(--r50)";

  return (
    <>
      <div style={{display:"flex",gap:0,borderBottom:"2px solid var(--n200)",marginBottom:24}}>
        {[{id:"akurasi",label:"Monitor Akurasi"},{id:"distribusi",label:"Distribusi Mingguan"}].map(t=>(
          <button key={t.id} style={{...S.tab,...(monitorTab===t.id?S.tabActive:{})}} onClick={()=>setMonitorTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {/* ════════ MONITOR AKURASI ════════ */}
      {monitorTab==="akurasi" && (
        <>
          <div style={S.pageHeader}>
            <div><h2 style={{...T.h5,color:"var(--n1000)"}}>Monitor Akurasi Prediksi</h2><p style={{...T.br,color:"var(--n500)"}}>Perbandingan prediksi AI vs data aktual</p></div>
          </div>

          {!forecastData ? (
            <div style={{...S.card,textAlign:"center",padding:48}}><p style={{...T.br,color:"var(--n500)"}}>Generate forecast terlebih dahulu dari Dashboard.</p></div>
          ) : (<>
            {/* Filters */}
            <div style={{display:"flex",gap:12,marginBottom:20,flexWrap:"wrap",alignItems:"center"}}>
              <div style={{display:"flex",gap:0,borderBottom:"2px solid var(--n200)"}}>
                {SITES_LIST.map(([site])=>(
                  <button key={site} style={{...S.tab,padding:"8px 14px",fontSize:".8125rem",...(mSite===site?S.tabActive:{})}} onClick={()=>setMSite(site)}>{site}</button>
                ))}
              </div>
              <div style={{display:"flex",gap:6,marginLeft:"auto"}}>
                <select style={{...S.selectTrigger,height:36,fontSize:".8125rem",padding:"0 10px",minWidth:80,borderRadius:8}} value={mYear} onChange={e=>setMYear(+e.target.value)}>
                  {[2024,2025,2026].map(y=><option key={y} value={y}>{y}</option>)}
                </select>
                {["monthly","weekly","daily"].map(h=>(
                  <span key={h} style={{...S.chip,...(mHorizon===h?S.chipActive:{})}} onClick={()=>setMHorizon(h)}>{h==="monthly"?"Bulanan":h==="weekly"?"Mingguan":"Harian"}</span>
                ))}
              </div>
              <select style={{...S.selectTrigger,height:36,fontSize:".8125rem",padding:"0 10px",minWidth:140,borderRadius:8}} value={mParam} onChange={e=>setMParam(e.target.value)}>
                {PARAM_OPTS.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>

            {/* Accuracy Metric Cards */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:20}}>
              {[
                {label:"Akurasi AI Weather",value:`${aiMetrics.accuracy}%`,sub:`MAE: ${aiMetrics.mae} | RMSE: ${aiMetrics.rmse}`,color:accColor(aiMetrics.accuracy),bg:accBg(aiMetrics.accuracy)},
                ...(show3rd?[{label:"Akurasi 3rd Party",value:`${tpMetrics.accuracy}%`,sub:`MAE: ${tpMetrics.mae} | RMSE: ${tpMetrics.rmse}`,color:accColor(tpMetrics.accuracy),bg:accBg(tpMetrics.accuracy)}]:[]),
                {label:"Selisih",value:show3rd?`${(aiMetrics.accuracy-tpMetrics.accuracy)>0?"+":""}${(aiMetrics.accuracy-tpMetrics.accuracy).toFixed(1)}%`:"—",sub:show3rd?(aiMetrics.accuracy>=tpMetrics.accuracy?"AI Weather lebih akurat":"3rd Party lebih akurat"):"Aktifkan 3rd Party untuk membandingkan",color:show3rd?(aiMetrics.accuracy>=tpMetrics.accuracy?"var(--g500)":"var(--r500)"):"var(--n500)",bg:show3rd?(aiMetrics.accuracy>=tpMetrics.accuracy?"var(--g50)":"var(--r50)"):"var(--n50)"},
              ].map(c=>(
                <div key={c.label} style={{...S.card,borderLeft:`4px solid ${c.color}`}}>
                  <div style={{...T.bs,color:"var(--n500)",marginBottom:4}}>{c.label}</div>
                  <div style={{...T.h5,color:c.color}}>{c.value}</div>
                  <div style={{...T.bs,color:"var(--n400)",marginTop:4}}>{c.sub}</div>
                </div>
              ))}
            </div>

            {/* Chart */}
            <div style={S.card}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
                <div style={{display:"flex",alignItems:"center",gap:16}}>
                  <span style={{...T.bs,display:"flex",alignItems:"center",gap:4}}><span style={{width:20,height:3,borderRadius:2,background:"#006CEB"}} /> Prediksi AI</span>
                  <span style={{...T.bs,display:"flex",alignItems:"center",gap:4}}><span style={{width:20,height:3,borderRadius:2,background:"#159367"}} /> Data Aktual</span>
                  {show3rd && <span style={{...T.bs,display:"flex",alignItems:"center",gap:4}}><span style={{width:20,height:3,borderRadius:2,background:"#E5AC00",borderStyle:"dashed"}} /> 3rd Party</span>}
                </div>
                <label style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",...T.bs,color:"var(--n600)"}} onClick={()=>setShow3rd(!show3rd)}>
                  <Switch checked={show3rd} onChange={()=>setShow3rd(!show3rd)} />
                  Bandingkan 3rd Party
                </label>
              </div>

              <div style={{width:"100%",height:320}}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{top:5,right:20,bottom:5,left:10}}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFF1F3" />
                    <XAxis dataKey="period" tick={{fontSize:11,fill:"#8B949C"}} angle={-20} textAnchor="end" height={50} />
                    <YAxis tick={{fontSize:11,fill:"#8B949C"}} />
                    <Tooltip contentStyle={{borderRadius:8,border:"1px solid #DEE3E7",fontSize:13}} />
                    <Line type="monotone" dataKey="prediksi" stroke="#006CEB" strokeWidth={2.5} dot={{r:4,fill:"#006CEB"}} name="Prediksi AI" />
                    <Line type="monotone" dataKey="aktual" stroke="#159367" strokeWidth={2.5} dot={{r:4,fill:"#159367"}} name="Data Aktual" />
                    {show3rd && <Line type="monotone" dataKey="thirdParty" stroke="#E5AC00" strokeWidth={2} strokeDasharray="6 3" dot={{r:3,fill:"#E5AC00"}} name="3rd Party" />}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div style={{...S.pagination}}><span style={{...T.bs,color:"var(--n400)"}}>{mSite} — {mYear} — {PARAM_OPTS.find(p=>p.value===mParam)?.label} — Aktual: {aiMetrics.count} bulan tersedia</span></div>
            </div>
          </>)}
        </>
      )}

      {/* ════════ DISTRIBUSI MINGGUAN ════════ */}
      {monitorTab==="distribusi" && (
        <>
          <div style={S.pageHeader}>
            <div><h2 style={{...T.h5,color:"var(--n1000)"}}>Distribusi Mingguan</h2><p style={{...T.br,color:"var(--n500)"}}>Persentase realisasi curah hujan aktual terhadap prediksi bulanan per area</p></div>
          </div>

          {!forecastData ? (
            <div style={{...S.card,textAlign:"center",padding:48}}><p style={{...T.br,color:"var(--n500)"}}>Generate forecast terlebih dahulu dari Dashboard.</p></div>
          ) : (<>
            {/* Month selector */}
            {(()=>{
              const maxMonth = distYear < curYear ? 11 : distYear === curYear ? curMonth - 1 : -1;
              const availMonths = MONTH_NAMES_ID.map((m,i)=>({name:m,idx:i})).filter((_,i)=>i<=maxMonth);
              if(availMonths.length===0) return <div style={{...S.notif,background:"var(--y50)",color:"var(--y700)",borderColor:"var(--y200)",marginBottom:20}}>{I.warn} Belum ada data aktual untuk tahun {distYear}. Data aktual tersedia sampai {MONTH_NAMES_ID[curMonth-1]} {curYear}.</div>;
              return (
                <div style={{display:"flex",gap:8,marginBottom:20,alignItems:"center"}}>
                  <select style={{...S.selectTrigger,height:36,fontSize:".8125rem",padding:"0 10px",minWidth:80,borderRadius:8}} value={distYear} onChange={e=>{const y=+e.target.value;setDistYear(y);const mx=y<curYear?11:y===curYear?curMonth-1:-1;if(distMonth>mx&&mx>=0)setDistMonth(mx)}}>
                    {[2024,2025,2026].map(y=><option key={y} value={y}>{y}</option>)}
                  </select>
                  <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                    {availMonths.map(({name,idx})=>(
                      <span key={idx} style={{...S.chip,fontSize:".75rem",height:30,...(distMonth===idx?S.chipActive:{})}} onClick={()=>setDistMonth(idx)}>{name.slice(0,3)}</span>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Legend */}
            <div style={{display:"flex",gap:16,marginBottom:12}}>
              <span style={{...T.bs,display:"flex",alignItems:"center",gap:4}}><span style={{width:12,height:12,borderRadius:2,background:"var(--g50)",border:"1px solid var(--g200)"}} /> On track (15-35%)</span>
              <span style={{...T.bs,display:"flex",alignItems:"center",gap:4}}><span style={{width:12,height:12,borderRadius:2,background:"var(--y50)",border:"1px solid var(--y200)"}} /> Deviasi sedang</span>
              <span style={{...T.bs,display:"flex",alignItems:"center",gap:4}}><span style={{width:12,height:12,borderRadius:2,background:"var(--r50)",border:"1px solid var(--r200)"}} /> Deviasi tinggi</span>
            </div>

            <div style={S.card}>
              <div style={S.tableWrap}>
                <table style={S.table}>
                  <thead><tr>
                    <th style={S.th}>Area</th>
                    <th style={{...S.th,textAlign:"right"}}>Prediksi Bulanan (mm)</th>
                    {distData[0]?.weeks.map((_,i)=>(
                      <th key={i} style={{...S.th,textAlign:"center",minWidth:100}}>W{i+1}<br/><span style={{fontWeight:400,fontSize:".65rem"}}>mm / %</span></th>
                    ))}
                    <th style={{...S.th,textAlign:"right"}}>Total Aktual</th>
                    <th style={{...S.th,textAlign:"right"}}>Realisasi %</th>
                  </tr></thead>
                  <tbody>
                    {distData.map((d,i)=>(
                      <tr key={i} style={S.tr}>
                        <td style={{...S.td,fontWeight:600}}>{d.site}<span style={{...T.bs,color:"var(--n400)",display:"block"}}>{d.pit}</span></td>
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",fontWeight:600}}>{d.predBulanan.toFixed(1)}</td>
                        {d.weeks.map((w,wi)=>(
                          <td key={wi} style={{...S.td,textAlign:"center",background:pctBg(w.pct),padding:"8px 6px"}}>
                            <div style={{fontFamily:"monospace",fontWeight:600,fontSize:".8125rem"}}>{w.actual}</div>
                            <div style={{fontFamily:"monospace",fontSize:".7rem",color:pctColor(w.pct),fontWeight:600}}>{w.pct.toFixed(1)}%</div>
                          </td>
                        ))}
                        <td style={{...S.td,textAlign:"right",fontFamily:"monospace",fontWeight:600}}>{d.totalAktual.toFixed(1)}</td>
                        <td style={{...S.td,textAlign:"right"}}>
                          <span style={{...S.badge,background:d.totalPct>=80&&d.totalPct<=120?"var(--g50)":d.totalPct>=60&&d.totalPct<=140?"var(--y50)":"var(--r50)",color:d.totalPct>=80&&d.totalPct<=120?"var(--g700)":d.totalPct>=60&&d.totalPct<=140?"var(--y700)":"var(--r700)",fontFamily:"monospace"}}>{d.totalPct.toFixed(1)}%</span>
                        </td>
                      </tr>
                    ))}
                    {/* Summary row */}
                    <tr style={{background:"var(--n50)"}}>
                      <td style={{...S.td,fontWeight:700}} colSpan={2}>TOTAL / RATA-RATA</td>
                      {distData[0]?.weeks.map((_,wi)=>{
                        const wTotal = distData.reduce((s,d)=>s+(d.weeks[wi]?.actual||0),0);
                        const wPred = distData.reduce((s,d)=>s+d.predBulanan,0);
                        const wPct = wPred>0?(wTotal/wPred*100):0;
                        return <td key={wi} style={{...S.td,textAlign:"center",fontFamily:"monospace",fontWeight:700,fontSize:".8125rem"}}>{wTotal.toFixed(1)}<div style={{fontSize:".7rem",color:pctColor(wPct)}}>{wPct.toFixed(1)}%</div></td>;
                      })}
                      <td style={{...S.td,textAlign:"right",fontFamily:"monospace",fontWeight:700}}>{distData.reduce((s,d)=>s+d.totalAktual,0).toFixed(1)}</td>
                      <td style={{...S.td,textAlign:"right",fontFamily:"monospace",fontWeight:700}}>{(distData.reduce((s,d)=>s+d.totalPct,0)/distData.length).toFixed(1)}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style={S.pagination}><span style={{...T.bs,color:"var(--n400)"}}>{MONTH_NAMES_ID[distMonth]} {distYear} — {distData[0]?.weeks.length} minggu — {distData.length} area</span></div>
            </div>
          </>)}
        </>
      )}
    </>
  );
}

/* ══════════════════════════════════════════════
   UPLOAD DATASET PAGE
   ══════════════════════════════════════════════ */
function UploadDataset({ uploadTab, setUploadTab, datasetLibs, setDatasetLibs, uploadHistory, setUploadHistory, locations, dialog, setDialog, editItem, setEditItem, showToast }) {
  /* ─── Setting Dataset Tab ─── */
  const [dsForm, setDsForm] = useState(null);
  const [colForm, setColForm] = useState({ name:"", valueType:"String", mandatory:false, usedByModel:false });
  const [deleteId, setDeleteId] = useState(null);

  const openDsForm = (ds=null) => {
    if (ds) setDsForm({ ...ds, columns: ds.columns.map(c=>({...c})) });
    else setDsForm({ id:null, name:"", columns:[], schedule:"Bulanan", maxUploadDate:5, type:"dataset", horizon:null, active:true, uploadCount:0 });
    setDialog("dataset-lib");
  };
  const addColumn = () => {
    if (!colForm.name) { showToast("Nama kolom wajib diisi","error"); return; }
    if (dsForm.columns.find(c=>c.name.toLowerCase()===colForm.name.toLowerCase())) { showToast("Nama kolom sudah ada","error"); return; }
    setDsForm({...dsForm, columns:[...dsForm.columns, {...colForm, id:uid()}]});
    setColForm({ name:"", valueType:"String", mandatory:false, usedByModel:false });
  };
  const removeColumn = (cid) => { setDsForm({...dsForm, columns:dsForm.columns.filter(c=>c.id!==cid)}); };
  const saveDsLib = () => {
    if (!dsForm.name) { showToast("Nama dataset wajib diisi","error"); return; }
    if (dsForm.columns.length===0) { showToast("Minimal 1 kolom harus ditambahkan","error"); return; }
    if (dsForm.type==="prediksi"&&!dsForm.horizon) { showToast("Pilih horizon untuk prediksi","error"); return; }
    if (dsForm.id) {
      setDatasetLibs(prev=>prev.map(d=>d.id===dsForm.id?{...d,...dsForm}:d));
      showToast("Dataset library berhasil diperbarui");
    } else {
      const dup = datasetLibs.find(d=>d.name.toLowerCase()===dsForm.name.toLowerCase());
      if (dup) { showToast("Nama dataset sudah digunakan","error"); return; }
      setDatasetLibs(prev=>[...prev,{...dsForm,id:uid(),uploadCount:0}]);
      showToast("Dataset library berhasil dibuat");
    }
    setDialog(null); setDsForm(null);
  };
  const deleteDsLib = (id) => {
    const ds = datasetLibs.find(d=>d.id===id);
    if (ds?.uploadCount>0) {
      setDatasetLibs(prev=>prev.map(d=>d.id===id?{...d,active:!d.active}:d));
      showToast(ds.active?"Dataset dinonaktifkan":"Dataset diaktifkan");
      return;
    }
    setDeleteId(id); setDialog("deleteDataset");
  };
  const confirmDeleteDs = () => { setDatasetLibs(prev=>prev.filter(d=>d.id!==deleteId)); setDialog(null); showToast("Dataset library berhasil dihapus"); };

  /* ─── Upload Data / Prediksi Tab ─── */
  const [selectedDs, setSelectedDs] = useState("");
  const [uploadStep, setUploadStep] = useState("select"); // select -> validate -> review -> done
  const [uploadFile, setUploadFile] = useState(null);
  const [validationErrors, setValidationErrors] = useState([]);
  const [previewData, setPreviewData] = useState(null);

  const filteredLibs = datasetLibs.filter(d=>d.active);

  const simulateUpload = () => {
    if (!selectedDs) { showToast("Pilih dataset terlebih dahulu","error"); return; }
    setUploadStep("validate");
    const ds = datasetLibs.find(d=>d.id===selectedDs);
    // Simulate validation
    setTimeout(()=>{
      const hasError = Math.random() > 0.7;
      if (hasError) {
        setValidationErrors([
          { row:45, column:"Date", error:"Format tanggal tidak valid, expected: d-MMM-yy" },
          { row:78, column:"Rainfall", error:"Value harus numeric, ditemukan: 'N/A'" },
          { row:112, column:"Site", error:"Site 'XYZ' tidak ditemukan di Location Area aktif" },
        ]);
        setUploadStep("select");
        showToast("Validasi gagal, perbaiki file dan coba lagi","error");
      } else {
        setValidationErrors([]);
        const rows = Math.floor(Math.random()*200)+120;
        const sites = [["LMO","PIT OS"],["BMO1","PIT K12"],["BMO2","PIT E"],["BMO3","PIT S2"],["GMO","PIT L"],["PMO","PIT H"],["SMO","PIT C2"]];
        const siteIdx = Math.floor(Math.random()*sites.length);
        const [site,pit] = sites[siteIdx];
        const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
        setPreviewData({ rows, cols:ds.columns.length, dsName:ds.name, columns:ds.columns, sampleRows: Array.from({length:5},(_,i)=>{
          const day = i+1;
          const mon = months[Math.floor(Math.random()*12)];
          const hasRain = Math.random()>0.4;
          return ds.columns.map(c=>{
            if(c.name==="Site") return site;
            if(c.name==="Pit") return pit;
            if(c.name==="Date"||c.valueType==="Datetime") return `${day}-${mon}-26`;
            if(c.name==="Duration") return hasRain?(Math.random()*12).toFixed(2):"-";
            if(c.name==="Frequency") return hasRain?String(Math.floor(Math.random()*5)+1):"-";
            if(c.name==="Rainfall"||c.name==="Rainfall_Prediksi"||c.name==="Duration_Prediksi") return hasRain?(Math.random()*60).toFixed(1):"-";
            if(c.name==="Tonase") return (Math.random()*50000+10000).toFixed(0);
            if(c.name==="Status_Operasi") return hasRain?"Stop":"Operasi";
            if(c.valueType==="Decimal") return (Math.random()*50).toFixed(1);
            return site;
          });
        }) });
        setUploadStep("review");
      }
    }, 1500);
  };

  const confirmUpload = () => {
    const ds = datasetLibs.find(d=>d.id===selectedDs);
    const sites = ["LMO","BMO1","BMO2","BMO3","GMO","PMO","SMO"];
    const site = sites[Math.floor(Math.random()*sites.length)];
    const mon = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][new Date().getMonth()];
    const fName = ds.type==="prediksi" ? `${ds.name.replace(/\s/g,"_")}_${mon}_2026.csv` : `${site}_Upload_${mon}_2026.xlsx`;
    const newEntry = { id:uid(), fileName:fName, datasetId:ds.id, datasetName:ds.name, type:ds.type, uploadDate:new Date().toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"}), uploadBy:"Admin User", status:"processing", rows:previewData.rows };
    setUploadHistory(prev=>[newEntry,...prev]);
    setDatasetLibs(prev=>prev.map(d=>d.id===selectedDs?{...d,uploadCount:d.uploadCount+1}:d));
    showToast("Data berhasil di-upload dan sedang diproses");
    setTimeout(()=>{setUploadHistory(prev=>prev.map(h=>h.id===newEntry.id?{...h,status:"processed"}:h))},3000);
    setUploadStep("select"); setSelectedDs(""); setUploadFile(null); setPreviewData(null);
  };

  const resetUpload = () => { setUploadStep("select"); setSelectedDs(""); setUploadFile(null); setPreviewData(null); setValidationErrors([]); };

  /* ─── Upload History Tab ─── */
  const [histSearch, setHistSearch] = useState("");
  const [histFilter, setHistFilter] = useState("all");

  const filteredHistory = uploadHistory.filter(h => {
    if (histFilter!=="all" && h.type!==histFilter) return false;
    if (histSearch && !h.fileName.toLowerCase().includes(histSearch.toLowerCase()) && !h.datasetName.toLowerCase().includes(histSearch.toLowerCase())) return false;
    return true;
  });

  const tabItems = [
    { id:"setting", label:"Setting Dataset" },
    { id:"upload-data", label:"Upload Data" },
    { id:"upload-history", label:"Upload History" },
  ];

  return (
    <>
      <div style={{display:"flex",gap:0,borderBottom:"2px solid var(--n200)",marginBottom:24}}>
        {tabItems.map(t=>(
          <button key={t.id} style={{...S.tab,...(uploadTab===t.id?S.tabActive:{})}} onClick={()=>{setUploadTab(t.id);resetUpload()}}>{t.label}</button>
        ))}
      </div>

      {/* ════════ SETTING DATASET ════════ */}
      {uploadTab==="setting" && (
        <>
          <div style={S.pageHeader}>
            <div><h2 style={{...T.h5,color:"var(--n1000)"}}>Setting Dataset Library</h2><p style={{...T.br,color:"var(--n500)"}}>Konfigurasi format dan aturan dataset yang dapat di-upload</p></div>
            <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={()=>openDsForm()}>{I.plus} Tambah Dataset</button>
          </div>
          <div style={{...S.notif,background:"var(--b50)",color:"var(--b700)",borderColor:"var(--b200)",marginBottom:20}}>{I.info} <span>Konfigurasi dataset digunakan untuk memvalidasi file yang di-upload. Dataset yang sudah memiliki data hanya bisa dinonaktifkan.</span></div>
          <div style={S.card}>
            <div style={S.tableWrap}>
              <table style={S.table}>
                <thead><tr>
                  <th style={S.th}>Nama Dataset</th><th style={S.th}>Tipe</th><th style={S.th}>Kolom</th><th style={S.th}>Jadwal</th><th style={S.th}>Upload</th><th style={S.th}>Status</th><th style={S.th}>Aksi</th>
                </tr></thead>
                <tbody>
                  {datasetLibs.map(d=>(
                    <tr key={d.id} style={{...S.tr,...(!d.active?{opacity:.5}:{})}}>
                      <td style={{...S.td,fontWeight:600}}>
                        <div>{d.name}</div>
                        {d.type==="prediksi" && <span style={{...T.bs,color:"var(--n500)"}}>Horizon: {d.horizon}</span>}
                      </td>
                      <td style={S.td}><span style={{...S.badge,...(d.type==="dataset"?S.badgeInfo:{background:"#F3EAFF",color:"#6B21A8"})}}>{d.type==="dataset"?"Dataset":"Prediksi 3rd Party"}</span></td>
                      <td style={S.td}><span style={{display:"flex",alignItems:"center",gap:4}}>{I.cols} {d.columns.length} kolom</span></td>
                      <td style={S.td}>
                        <div style={{display:"flex",alignItems:"center",gap:4}}>{I.clock} {d.schedule}</div>
                        <span style={{...T.bs,color:"var(--n500)"}}>Maks tgl {d.maxUploadDate}</span>
                      </td>
                      <td style={S.td}><span style={{...S.badge,...S.badgeNeutral}}>{d.uploadCount} file</span></td>
                      <td style={S.td}><Badge status={d.active?"active":"inactive"} /></td>
                      <td style={S.td}>
                        <div style={{display:"flex",gap:4}}>
                          <button style={S.iconBtn} onClick={()=>openDsForm(d)}>{I.edit}</button>
                          <button style={{...S.iconBtn,color:d.uploadCount>0?(d.active?"var(--o500)":"var(--g500)"):"var(--r500)"}} onClick={()=>deleteDsLib(d.id)} title={d.uploadCount>0?(d.active?"Nonaktifkan":"Aktifkan"):"Hapus"}>{d.uploadCount>0?(d.active?I.x:I.check):I.trash}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {datasetLibs.length===0 && <tr><td colSpan={7} style={{...S.td,textAlign:"center",color:"var(--n400)",padding:32}}>Belum ada dataset library. Buat konfigurasi pertama.</td></tr>}
                </tbody>
              </table>
            </div>
            <div style={S.pagination}><span style={{...T.bs,color:"var(--n500)"}}>Menampilkan {datasetLibs.length} dataset library</span></div>
          </div>
        </>
      )}

      {/* ════════ UPLOAD DATA / PREDIKSI ════════ */}
      {uploadTab==="upload-data" && (
        <>
          <div style={S.pageHeader}>
            <div>
              <h2 style={{...T.h5,color:"var(--n1000)"}}>Upload Data</h2>
              <p style={{...T.br,color:"var(--n500)"}}>Upload file dataset atau prediksi sesuai konfigurasi yang sudah di-setup</p>
            </div>
          </div>

          {filteredLibs.length===0 && (
            <div style={{...S.notif,background:"var(--y50)",color:"var(--y700)",borderColor:"var(--y200)",marginBottom:20}}>{I.warn} <span>Belum ada konfigurasi dataset. Silakan buat terlebih dahulu di tab <a style={{color:"var(--p)",cursor:"pointer",fontWeight:600}} onClick={()=>setUploadTab("setting")}>Setting Dataset</a>.</span></div>
          )}

          {(uploadStep==="select" || uploadStep==="validate") && (
            <div style={S.card}>
              <div style={{display:"flex",flexDirection:"column",gap:20}}>
                <div>
                  <h3 style={{...T.h6,color:"var(--n1000)",marginBottom:12}}>1. Pilih Dataset</h3>
                  <HzSelect label="Dataset" value={selectedDs} options={filteredLibs.map(d=>({value:d.id,label:d.name+(d.type==="prediksi"?` [Prediksi ${d.horizon}]`:` [Dataset]`)}))} onChange={v=>setSelectedDs(v)} placeholder="Pilih dataset yang akan di-upload..." />
                  {selectedDs && (()=>{
                    const ds = datasetLibs.find(d=>d.id===selectedDs);
                    return ds ? (
                      <div style={{marginTop:12,padding:12,background:"var(--n50)",borderRadius:8,border:"1px solid var(--n100)"}}>
                        <span style={{...T.bs,fontWeight:600,color:"var(--n700)",display:"block",marginBottom:6}}>Kolom yang diharapkan:</span>
                        <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                          {ds.columns.map(c=>(
                            <span key={c.id} style={{...S.badge,background:c.mandatory?"var(--b50)":"var(--n100)",color:c.mandatory?"var(--b700)":"var(--n600)",border:"1px solid "+(c.mandatory?"var(--b200)":"var(--n200)"),fontSize:".7rem"}}>
                              {c.name} <span style={{opacity:.7}}>({c.valueType})</span> {c.mandatory&&"*"}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null;
                  })()}
                </div>
                <div>
                  <h3 style={{...T.h6,color:"var(--n1000)",marginBottom:12}}>2. Upload File</h3>
                  <div style={{...S.uploadArea,...(selectedDs?{}:{opacity:.5,pointerEvents:"none"})}} onClick={()=>{if(selectedDs)setUploadFile({name:`data_upload_${Date.now()}.csv`,size:"1.2 MB"})}}>
                    {uploadFile ? (
                      <div style={{display:"flex",alignItems:"center",gap:12}}>
                        <div style={{...S.docIcon,background:"var(--g500)"}}>CSV</div>
                        <div>
                          <div style={{...T.rs,color:"var(--n900)"}}>{uploadFile.name}</div>
                          <div style={{...T.bs,color:"var(--n500)"}}>{uploadFile.size}</div>
                        </div>
                        <button style={{...S.iconBtn,color:"var(--r500)"}} onClick={e=>{e.stopPropagation();setUploadFile(null)}}>{I.x}</button>
                      </div>
                    ) : (
                      <>
                        <div style={{width:48,height:48,borderRadius:"50%",background:"var(--p-pale)",color:"var(--p)",display:"flex",alignItems:"center",justifyContent:"center"}}>{I.upload}</div>
                        <span style={{...T.rs,color:"var(--n900)"}}>Klik untuk upload file</span>
                        <span style={{...T.bs,color:"var(--n500)"}}>Format: CSV, XLS, XLSX — Maks 20MB</span>
                      </>
                    )}
                  </div>
                </div>

                {validationErrors.length>0 && (
                  <div style={{...S.notif,background:"var(--r50)",color:"var(--r700)",borderColor:"var(--r200)",flexDirection:"column",gap:8}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,fontWeight:600}}>{I.warn} Validasi Gagal — {validationErrors.length} error ditemukan</div>
                    <div style={{display:"flex",flexDirection:"column",gap:4}}>
                      {validationErrors.map((e,i)=>(
                        <span key={i} style={{...T.bs}}>Baris {e.row}, Kolom "{e.column}": {e.error}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{display:"flex",gap:12,justifyContent:"flex-end"}}>
                  {uploadFile && <button style={{...S.btn,...S.btnSec,...S.btnMd}} onClick={resetUpload}>Reset</button>}
                  <button style={{...S.btn,...S.btnPrimary,...S.btnMd,...(!selectedDs||!uploadFile||uploadStep==="validate"?{opacity:.5,pointerEvents:"none"}:{})}} onClick={simulateUpload}>
                    {uploadStep==="validate" ? <><span style={{display:"inline-block",width:16,height:16,border:"2px solid #fff",borderTopColor:"transparent",borderRadius:"50%",animation:"spin 1s linear infinite"}} /> Memvalidasi...</> : <>{I.upload} Validasi & Upload</>}
                  </button>
                </div>
              </div>
            </div>
          )}

          {uploadStep==="review" && previewData && (
            <div style={S.card}>
              <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}>
                <div style={{width:40,height:40,borderRadius:8,background:"var(--g50)",color:"var(--g500)",display:"flex",alignItems:"center",justifyContent:"center"}}>{I.check}</div>
                <div>
                  <h3 style={{...T.h6,color:"var(--n1000)"}}>Validasi Berhasil</h3>
                  <p style={{...T.bs,color:"var(--n500)"}}>Review data sebelum dikonfirmasi</p>
                </div>
                <span style={{...S.badge,...S.badgeInfo,marginLeft:"auto"}}>{previewData.rows} baris × {previewData.cols} kolom</span>
              </div>

              <div style={{...S.notif,background:"var(--g50)",color:"var(--g700)",borderColor:"var(--g200)",marginBottom:16}}>{I.info} <span>Dataset: <strong>{previewData.dsName}</strong> — Semua kolom valid, tipe data sesuai, mandatory field terisi.</span></div>

              <div style={{marginBottom:20}}>
                <span style={{...T.rs,color:"var(--n900)",marginBottom:8,display:"block"}}>Preview Data (5 baris pertama)</span>
                <div style={S.tableWrap}>
                  <table style={S.table}>
                    <thead><tr>{previewData.columns.map(c=><th key={c.id} style={S.th}>{c.name}</th>)}</tr></thead>
                    <tbody>
                      {previewData.sampleRows.map((row,ri)=>(
                        <tr key={ri} style={S.tr}>{row.map((cell,ci)=><td key={ci} style={{...S.td,fontFamily:previewData.columns[ci]?.valueType==="Decimal"||previewData.columns[ci]?.valueType==="Integer"||previewData.columns[ci]?.valueType==="Datetime"?"monospace":"inherit",fontSize:".8125rem"}}>{cell}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div style={{display:"flex",gap:12,justifyContent:"flex-end"}}>
                <button style={{...S.btn,...S.btnSec,...S.btnMd}} onClick={resetUpload}>Batal</button>
                <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={confirmUpload}>{I.save} Konfirmasi Submit</button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ════════ UPLOAD HISTORY ════════ */}
      {uploadTab==="upload-history" && (
        <>
          <div style={S.pageHeader}>
            <div><h2 style={{...T.h5,color:"var(--n1000)"}}>Upload History</h2><p style={{...T.br,color:"var(--n500)"}}>Riwayat semua dataset yang sudah di-upload</p></div>
          </div>
          <div style={S.card}>
            <div style={{display:"flex",gap:12,alignItems:"center",marginBottom:16,flexWrap:"wrap"}}>
              <div style={{maxWidth:300,flex:1}}><HzInput icon={I.search} value={histSearch} onChange={setHistSearch} placeholder="Cari file atau dataset..." small /></div>
              <div style={{display:"flex",gap:8}}>
                {[["all","Semua"],["dataset","Dataset"],["prediksi","Prediksi"]].map(([v,l])=>(
                  <span key={v} style={{...S.chip,...(histFilter===v?S.chipActive:{})}} onClick={()=>setHistFilter(v)}>{l}</span>
                ))}
              </div>
            </div>
            <div style={S.tableWrap}>
              <table style={S.table}>
                <thead><tr>
                  <th style={S.th}>Nama File</th><th style={S.th}>Dataset</th><th style={S.th}>Tipe</th><th style={S.th}>Tanggal Upload</th><th style={S.th}>Action By</th><th style={S.th}>Rows</th><th style={S.th}>Status</th>
                </tr></thead>
                <tbody>
                  {filteredHistory.map(h=>(
                    <tr key={h.id} style={S.tr}>
                      <td style={{...S.td,fontWeight:600}}>
                        <div style={{display:"flex",alignItems:"center",gap:8}}>
                          <span style={{color:"var(--p)"}}>{I.file}</span>
                          {h.fileName}
                        </div>
                      </td>
                      <td style={S.td}>{h.datasetName}</td>
                      <td style={S.td}><span style={{...S.badge,...(h.type==="dataset"?S.badgeInfo:{background:"#F3EAFF",color:"#6B21A8"})}}>{h.type==="dataset"?"Dataset":"Prediksi"}</span></td>
                      <td style={S.td}>{h.uploadDate}</td>
                      <td style={S.td}>{h.uploadBy}</td>
                      <td style={{...S.td,fontFamily:"monospace"}}>{h.rows>0?h.rows:"—"}</td>
                      <td style={S.td}><Badge status={h.status} /></td>
                    </tr>
                  ))}
                  {filteredHistory.length===0 && <tr><td colSpan={7} style={{...S.td,textAlign:"center",color:"var(--n400)",padding:32}}>Tidak ada data upload</td></tr>}
                </tbody>
              </table>
            </div>
            <div style={S.pagination}><span style={{...T.bs,color:"var(--n500)"}}>Menampilkan {filteredHistory.length} dari {uploadHistory.length} upload</span></div>
          </div>
        </>
      )}

      {/* ════════ DIALOGS ════════ */}
      {dialog==="dataset-lib" && dsForm && (
        <div style={S.overlay} onClick={()=>{setDialog(null);setDsForm(null)}}>
          <div style={{...S.dialog,maxWidth:680}} onClick={e=>e.stopPropagation()}>
            <div style={S.dialogHeader}>
              <span style={{...T.h6,color:"var(--n1000)"}}>{dsForm.id?"Edit Dataset Library":"Tambah Dataset Library Baru"}</span>
              <button style={S.dialogClose} onClick={()=>{setDialog(null);setDsForm(null)}}>{I.x}</button>
            </div>
            <div style={{...S.dialogBody,maxHeight:"65vh"}}>
              <div style={{display:"flex",flexDirection:"column",gap:16}}>
                <HzInput label="Nama Dataset" value={dsForm.name} onChange={v=>setDsForm({...dsForm,name:v})} placeholder="Masukkan nama dataset" />
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                  <HzSelect label="Tipe" value={dsForm.type} options={[{value:"dataset",label:"Dataset"},{value:"prediksi",label:"Prediksi 3rd Party"}]} onChange={v=>setDsForm({...dsForm,type:v,horizon:v==="dataset"?null:dsForm.horizon})} />
                  {dsForm.type==="prediksi" && (
                    <HzSelect label="Horizon" value={dsForm.horizon||""} options={[{value:"Monthly",label:"Monthly"},{value:"Weekly",label:"Weekly"},{value:"Daily",label:"Daily"}]} onChange={v=>setDsForm({...dsForm,horizon:v})} placeholder="Pilih horizon" />
                  )}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                  <HzSelect label="Jadwal Upload" value={dsForm.schedule} options={[{value:"Bulanan",label:"Bulanan"},{value:"Weekly",label:"Weekly"}]} onChange={v=>setDsForm({...dsForm,schedule:v})} />
                  <HzInput label="Maks Tanggal Upload" value={String(dsForm.maxUploadDate)} onChange={v=>setDsForm({...dsForm,maxUploadDate:parseInt(v)||1})} type="number" desc="Tanggal deadline upload" />
                </div>

                {/* Column Configuration */}
                <div style={{borderTop:"1px solid var(--n200)",paddingTop:16}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                    <div><span style={{...T.rs,color:"var(--n900)"}}>Konfigurasi Kolom</span><span style={{...T.bs,color:"var(--n500)",display:"block"}}>Definisikan kolom yang diharapkan pada file upload</span></div>
                    <span style={{...S.badge,...S.badgeNeutral}}>{dsForm.columns.length} kolom</span>
                  </div>

                  {dsForm.columns.length>0 && (
                    <div style={{...S.tableWrap,marginBottom:12}}>
                      <table style={S.table}>
                        <thead><tr>
                          <th style={S.th}>Nama Kolom</th><th style={S.th}>Value Type</th><th style={S.th}>Mandatory</th><th style={S.th}>Model</th><th style={{...S.th,width:40}}></th>
                        </tr></thead>
                        <tbody>
                          {dsForm.columns.map(c=>(
                            <tr key={c.id} style={S.tr}>
                              <td style={{...S.td,fontWeight:600,fontFamily:"monospace",fontSize:".8125rem"}}>{c.name}</td>
                              <td style={S.td}><span style={{...S.badge,...S.badgeNeutral}}>{c.valueType}</span></td>
                              <td style={S.td}>{c.mandatory ? <span style={{...S.badge,background:"var(--r50)",color:"var(--r700)"}}>Ya</span> : <span style={{...T.bs,color:"var(--n400)"}}>Tidak</span>}</td>
                              <td style={S.td}>{c.usedByModel ? <span style={{...S.badge,background:"var(--g50)",color:"var(--g700)"}}>Ya</span> : <span style={{...T.bs,color:"var(--n400)"}}>Tidak</span>}</td>
                              <td style={S.td}><button style={{...S.iconBtn,color:"var(--r500)"}} onClick={()=>removeColumn(c.id)}>{I.x}</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Add Column Form */}
                  <div style={{background:"var(--n50)",borderRadius:8,padding:12,border:"1px solid var(--n200)"}}>
                    <span style={{...T.bs,fontWeight:600,color:"var(--n700)",display:"block",marginBottom:8}}>Tambah Kolom Baru</span>
                    <div style={{display:"grid",gridTemplateColumns:"2fr 1.5fr auto auto auto",gap:8,alignItems:"center"}}>
                      <HzInput value={colForm.name} onChange={v=>setColForm({...colForm,name:v})} placeholder="Nama kolom" small />
                      <HzSelect label="" value={colForm.valueType} options={VALUE_TYPES.map(v=>({value:v,label:v}))} onChange={v=>setColForm({...colForm,valueType:v})} />
                      <label style={{display:"flex",alignItems:"center",gap:4,cursor:"pointer",whiteSpace:"nowrap",fontSize:".75rem",color:"var(--n700)"}} onClick={()=>setColForm({...colForm,mandatory:!colForm.mandatory})}>
                        <Checkbox checked={colForm.mandatory} /> Wajib
                      </label>
                      <label style={{display:"flex",alignItems:"center",gap:4,cursor:"pointer",whiteSpace:"nowrap",fontSize:".75rem",color:"var(--n700)"}} onClick={()=>setColForm({...colForm,usedByModel:!colForm.usedByModel})}>
                        <Checkbox checked={colForm.usedByModel} /> Model
                      </label>
                      <button style={{...S.btn,...S.btnPrimary,height:36,padding:"0 12px",fontSize:".8125rem",fontWeight:600}} onClick={addColumn}>{I.plus}</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div style={S.dialogFooter}>
              <button style={{...S.btn,...S.btnSec,...S.btnMd}} onClick={()=>{setDialog(null);setDsForm(null)}}>Batal</button>
              <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={saveDsLib}>{I.save} Simpan Dataset</button>
            </div>
          </div>
        </div>
      )}

      {dialog==="deleteDataset" && <ConfirmDialog title="Hapus Dataset Library" msg="Dataset library ini akan dihapus permanen. Pastikan tidak ada data yang menggunakannya." onClose={()=>setDialog(null)} onConfirm={confirmDeleteDs} />}
    </>
  );
}

/* ══════════════════════════════════════════════
   SHARED COMPONENTS
   ══════════════════════════════════════════════ */
function HzInput({ label, value, onChange, placeholder, type="text", icon, suffix, small, desc }) {
  const [focused, setFocused] = useState(false);
  const filled = value && value.length > 0;
  return (
    <div style={{display:"flex",flexDirection:"column",gap:4,width:"100%"}}>
      <div style={{...S.inputWrap,...(small?{height:40}:{}),...(focused?{borderColor:"var(--p)",boxShadow:"0 0 0 1px var(--p)"}:{}),position:"relative"}}>
        {icon && <span style={{display:"flex",color:"var(--n500)",flexShrink:0}}>{icon}</span>}
        {label && <label style={{...S.inputLabel,...(focused||filled?S.inputLabelUp:{}),...(focused?{color:"var(--p)"}:filled?{color:"var(--n700)"}:{}),left:icon?40:12}}>{label}</label>}
        <input type={type} value={value||""} onChange={e=>onChange?.(e.target.value)} placeholder={focused?placeholder:""} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={S.input} step={type==="number"?"0.0001":undefined} />
        {suffix}
      </div>
      {desc && <span style={{...T.bs,color:"var(--n500)",paddingLeft:12}}>{desc}</span>}
    </div>
  );
}

function HzSelect({ label, value, options, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const selected = options.find(o=>o.value===value);
  return (
    <div style={{position:"relative"}}>
      {label && <label style={{...T.bs,fontWeight:600,color:"var(--n900)",display:"block",marginBottom:4}}>{label}</label>}
      <div style={S.selectTrigger} onClick={()=>setOpen(!open)}>
        <span style={{color:selected?"var(--n1000)":"var(--n400)"}}>{selected?.label||placeholder||"Pilih..."}</span>
        <span style={{color:"var(--n500)",flexShrink:0}}>{I.chev}</span>
      </div>
      {open && (
        <div style={S.dropdown}>
          {options.map(o=>(
            <div key={o.value} style={{...S.dropdownItem,...(o.value===value?{color:"var(--p)",fontWeight:600,background:"var(--p-pale)"}:{})}} onClick={()=>{onChange(o.value);setOpen(false)}}>{o.label}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function Checkbox({ checked }) {
  return <span style={{...S.checkBox,...(checked?{background:"var(--p)",borderColor:"var(--p)"}:{})}}>{checked && I.check}</span>;
}

function Switch({ checked, onChange }) {
  return (
    <label style={{display:"flex",alignItems:"center",cursor:"pointer"}} onClick={e=>{e.stopPropagation();onChange?.()}}>
      <div style={{...S.switchTrack,...(checked?{background:"var(--p)"}:{})}}>
        <div style={{...S.switchThumb,...(checked?{left:22}:{})}} />
      </div>
    </label>
  );
}

function Badge({ status }) {
  const map = { active:{bg:"var(--g50)",color:"var(--g700)",label:"Aktif"}, inactive:{bg:"var(--r50)",color:"var(--r700)",label:"Non-aktif"}, pending:{bg:"var(--y50)",color:"var(--y700)",label:"Pending"}, default:{bg:"var(--b50)",color:"var(--b700)",label:"Default"}, ready:{bg:"var(--g50)",color:"var(--g700)",label:"Ready"}, processing:{bg:"var(--y50)",color:"var(--y700)",label:"Processing"}, processed:{bg:"var(--g50)",color:"var(--g700)",label:"Processed"}, failed:{bg:"var(--r50)",color:"var(--r700)",label:"Failed"} };
  const m = map[status]||map.active;
  return <span style={{...S.badge,background:m.bg,color:m.color}}>{m.label}</span>;
}

function Dialog({ title, onClose, onSave, saveLabel="Simpan", saveIcon, children, wide }) {
  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={{...S.dialog,...(wide?{maxWidth:600}:{})}} onClick={e=>e.stopPropagation()}>
        <div style={S.dialogHeader}><span style={{...T.h6,color:"var(--n1000)"}}>{title}</span><button style={S.dialogClose} onClick={onClose}>{I.x}</button></div>
        <div style={S.dialogBody}>{children}</div>
        <div style={S.dialogFooter}>
          <button style={{...S.btn,...S.btnSec,...S.btnMd}} onClick={onClose}>Batal</button>
          <button style={{...S.btn,...S.btnPrimary,...S.btnMd}} onClick={onSave}>{saveIcon} {saveLabel}</button>
        </div>
      </div>
    </div>
  );
}

function ConfirmDialog({ title, msg, onClose, onConfirm }) {
  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={{...S.dialog,maxWidth:420}} onClick={e=>e.stopPropagation()}>
        <div style={S.dialogHeader}><span style={{...T.h6,color:"var(--n1000)"}}>{title}</span><button style={S.dialogClose} onClick={onClose}>{I.x}</button></div>
        <div style={{...S.dialogBody,textAlign:"center",padding:"32px 24px"}}>
          <div style={{width:56,height:56,borderRadius:"50%",background:"var(--r50)",color:"var(--r500)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}>{I.trash}</div>
          <p style={{...T.ls,color:"var(--n1000)",marginBottom:8}}>{title}</p>
          <p style={{...T.br,color:"var(--n500)"}}>{msg}</p>
        </div>
        <div style={S.dialogFooter}>
          <button style={{...S.btn,...S.btnSec,...S.btnMd}} onClick={onClose}>Batal</button>
          <button style={{...S.btn,...S.btnMd,background:"var(--r500)",color:"#fff",border:"none"}} onClick={onConfirm}>{I.trash} Hapus</button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   STYLE TOKENS (Horizon DS mapped)
   ══════════════════════════════════════════════ */
const T = {
  h4: { fontSize:"1.5rem", lineHeight:1.3, fontWeight:700, letterSpacing:"-0.01em" },
  h5: { fontSize:"1.25rem", lineHeight:1.3, fontWeight:700, letterSpacing:"-0.01em" },
  h6: { fontSize:"1.125rem", lineHeight:1.3, fontWeight:700 },
  ls: { fontSize:"1rem", lineHeight:1.5, fontWeight:600 },
  lr: { fontSize:"1rem", lineHeight:1.5, fontWeight:400 },
  br: { fontSize:".875rem", lineHeight:1.5, fontWeight:400 },
  rs: { fontSize:".875rem", lineHeight:1.5, fontWeight:600 },
  bs: { fontSize:".75rem", lineHeight:1.5, fontWeight:400 },
};

const S = {
  // CSS custom property mapping
  loginPage: { display:"flex", height:"100vh", fontFamily:"'Inter',system-ui,sans-serif", "--p":"#006CEB","--p-medium":"#005BC4","--p-dark":"#004A9E","--p-light":"#4D94F1","--p-soft":"#B3D1F9","--p-pale":"#E6F0FD","--n0":"#FFF","--n50":"#F8F9FA","--n100":"#EFF1F3","--n200":"#DEE3E7","--n300":"#CED4DA","--n400":"#ADB5BD","--n500":"#8B949C","--n600":"#6C757D","--n700":"#495057","--n800":"#343A40","--n900":"#272D33","--n950":"#1E252E","--n1000":"#13171C","--r50":"#FFD9D9","--r200":"#FF8080","--r500":"#D92222","--r700":"#8C1515","--g50":"#CBF5E6","--g200":"#63E0B4","--g500":"#159367","--g700":"#0D6244","--b50":"#E6F0FD","--b200":"#80B3F5","--b500":"#006CEB","--b700":"#004A9E","--y50":"#FFFEDE","--y200":"#FFF172","--y500":"#E5AC00","--y700":"#997200","--o500":"#E45A18" },
  loginLeft: { flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:48, background:"#fff" },
  loginCard: { width:"100%", maxWidth:420 },
  loginLogo: { display:"flex", alignItems:"center", gap:10, marginBottom:32 },
  loginRight: { flex:1, background:"linear-gradient(135deg,#006CEB 0%,#003A78 100%)", display:"flex", alignItems:"center", justifyContent:"center", padding:48 },
  appLayout: { display:"flex", height:"100vh", overflow:"hidden", background:"#F8F9FA", fontFamily:"'Inter',system-ui,sans-serif", "--p":"#006CEB","--p-medium":"#005BC4","--p-dark":"#004A9E","--p-light":"#4D94F1","--p-soft":"#B3D1F9","--p-pale":"#E6F0FD","--n0":"#FFF","--n50":"#F8F9FA","--n100":"#EFF1F3","--n200":"#DEE3E7","--n300":"#CED4DA","--n400":"#ADB5BD","--n500":"#8B949C","--n600":"#6C757D","--n700":"#495057","--n800":"#343A40","--n900":"#272D33","--n950":"#1E252E","--n1000":"#13171C","--r50":"#FFD9D9","--r200":"#FF8080","--r500":"#D92222","--r700":"#8C1515","--g50":"#CBF5E6","--g200":"#63E0B4","--g500":"#159367","--g700":"#0D6244","--b50":"#E6F0FD","--b200":"#80B3F5","--b500":"#006CEB","--b700":"#004A9E","--y50":"#FFFEDE","--y200":"#FFF172","--y500":"#E5AC00","--y700":"#997200","--o500":"#E45A18" },
  appMain: { flex:1, overflow:"hidden", display:"flex", flexDirection:"column" },
  topbar: { display:"flex", alignItems:"center", justifyContent:"space-between", height:56, padding:"0 24px", background:"#fff", borderBottom:"1px solid #DEE3E7", flexShrink:0 },
  content: { flex:1, padding:24, overflowY:"auto" },
  sidebar: { display:"flex", flexDirection:"column", width:256, height:"100%", background:"#fff", borderRight:"1px solid #DEE3E7", transition:"width .2s", overflow:"hidden", flexShrink:0 },
  sidebarHeader: { display:"flex", alignItems:"center", justifyContent:"space-between", padding:16, height:56, flexShrink:0 },
  sidebarLogo: { display:"flex", alignItems:"center", gap:8, fontSize:"1rem", fontWeight:700, color:"#13171C", whiteSpace:"nowrap" },
  sidebarToggle: { width:28, height:28, borderRadius:6, border:"none", background:"transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", color:"#8B949C" },
  sidebarUser: { display:"flex", alignItems:"center", gap:12, padding:"12px 16px", margin:"0 8px 8px", borderRadius:8 },
  avatar: { width:36, height:36, borderRadius:"50%", background:"#B3D1F9", color:"#006CEB", display:"flex", alignItems:"center", justifyContent:"center", fontSize:".75rem", fontWeight:700, flexShrink:0 },
  userName: { fontSize:".875rem", fontWeight:600, color:"#272D33" },
  userRole: { fontSize:".75rem", color:"#8B949C" },
  sidebarNav: { flex:1, overflowY:"auto", padding:"0 8px", display:"flex", flexDirection:"column", gap:2 },
  navItem: { display:"flex", alignItems:"center", gap:12, height:40, padding:"0 12px", borderRadius:8, fontSize:".875rem", fontWeight:500, color:"#495057", cursor:"pointer", whiteSpace:"nowrap", border:"none", background:"transparent", fontFamily:"inherit", width:"100%", textAlign:"left", position:"relative", transition:"background .15s" },
  navActive: { background:"#E6F0FD", color:"#006CEB", fontWeight:600 },
  navIcon: { width:20, height:20, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 },
  navLabel: { overflow:"hidden", textOverflow:"ellipsis" },
  submenu: { display:"flex", flexDirection:"column", paddingLeft:44 },
  subItem: { display:"flex", alignItems:"center", height:36, padding:"0 12px", borderRadius:8, fontSize:".8125rem", fontWeight:400, color:"#6C757D", cursor:"pointer", transition:"background .15s", textDecoration:"none" },
  subActive: { background:"#E6F0FD", color:"#006CEB", fontWeight:600 },
  sidebarFooter: { flexShrink:0, padding:8, borderTop:"1px solid #EFF1F3", display:"flex", flexDirection:"column", gap:2 },
  pageHeader: { display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:24, gap:16 },
  card: { background:"#fff", border:"1px solid #DEE3E7", borderRadius:12, padding:24 },
  btn: { display:"inline-flex", alignItems:"center", justifyContent:"center", gap:8, border:"none", borderRadius:12, cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap", transition:"background .15s" },
  btnPrimary: { background:"#006CEB", color:"#fff" },
  btnSec: { background:"#fff", color:"#006CEB", border:"1px solid #006CEB" },
  btnMd: { height:40, padding:"0 16px", fontSize:"1rem", fontWeight:700 },
  btnLg: { height:48, padding:"0 24px", fontSize:"1rem", fontWeight:700 },
  tab: { padding:"12px 20px", fontSize:".875rem", fontWeight:600, color:"#8B949C", background:"none", border:"none", cursor:"pointer", borderBottom:"2px solid transparent", marginBottom:-2, transition:"color .15s" },
  tabActive: { color:"#006CEB", borderBottomColor:"#006CEB" },
  chip: { display:"inline-flex", alignItems:"center", padding:"6px 12px", borderRadius:9999, fontSize:".875rem", fontWeight:600, cursor:"pointer", border:"1px solid #CED4DA", background:"#fff", color:"#495057", transition:"all .15s", height:32, whiteSpace:"nowrap" },
  chipActive: { background:"#006CEB", color:"#fff", borderColor:"#006CEB" },
  tableWrap: { width:"100%", overflowX:"auto", border:"1px solid #DEE3E7", borderRadius:8 },
  table: { width:"100%", borderCollapse:"collapse", fontSize:".875rem" },
  th: { padding:"12px 16px", textAlign:"left", fontWeight:600, fontSize:".75rem", color:"#6C757D", background:"#F8F9FA", borderBottom:"1px solid #DEE3E7", whiteSpace:"nowrap", letterSpacing:".02em", textTransform:"uppercase" },
  td: { padding:"12px 16px", color:"#272D33", borderBottom:"1px solid #EFF1F3", lineHeight:1.5, verticalAlign:"middle" },
  tr: { transition:"background .1s" },
  pagination: { display:"flex", alignItems:"center", padding:"12px 16px", borderTop:"1px solid #DEE3E7" },
  badge: { display:"inline-flex", alignItems:"center", padding:"2px 8px", borderRadius:9999, fontSize:".75rem", fontWeight:600, lineHeight:1.5 },
  badgeInfo: { background:"#E6F0FD", color:"#004A9E" },
  badgeNeutral: { background:"#EFF1F3", color:"#6C757D" },
  iconBtn: { width:32, height:32, display:"flex", alignItems:"center", justifyContent:"center", border:"none", background:"transparent", cursor:"pointer", borderRadius:8, color:"#006CEB", transition:"background .15s" },
  notif: { display:"flex", gap:12, padding:"12px 16px", borderRadius:8, fontSize:".875rem", lineHeight:1.5, alignItems:"flex-start", border:"1px solid" },
  inputWrap: { display:"flex", alignItems:"center", gap:8, height:48, padding:"0 12px", border:"1px solid #CED4DA", borderRadius:8, background:"#fff", position:"relative", transition:"border-color .15s, box-shadow .15s" },
  inputLabel: { position:"absolute", top:"50%", transform:"translateY(-50%)", fontSize:".875rem", fontWeight:400, color:"#8B949C", background:"#fff", padding:"0 4px", pointerEvents:"none", transition:"all .15s", zIndex:1 },
  inputLabelUp: { top:0, transform:"translateY(-50%)", fontSize:".75rem", fontWeight:600 },
  input: { flex:1, border:"none", outline:"none", background:"transparent", fontFamily:"inherit", fontSize:".875rem", color:"#13171C", width:"100%", padding:0 },
  selectTrigger: { display:"flex", alignItems:"center", justifyContent:"space-between", height:48, padding:"0 12px", border:"1px solid #CED4DA", borderRadius:8, background:"#fff", cursor:"pointer", fontSize:".875rem", transition:"border-color .15s" },
  dropdown: { position:"absolute", left:0, right:0, top:"100%", border:"1px solid #DEE3E7", borderRadius:8, background:"#fff", boxShadow:"0 4px 16px rgba(0,0,0,.08)", padding:"4px 0", marginTop:4, zIndex:20 },
  dropdownItem: { padding:"8px 12px", fontSize:".875rem", color:"#13171C", cursor:"pointer" },
  checkBox: { width:18, height:18, border:"2px solid #CED4DA", borderRadius:4, display:"inline-flex", alignItems:"center", justifyContent:"center", flexShrink:0, transition:"all .15s", cursor:"pointer" },
  switchTrack: { width:44, height:24, borderRadius:12, background:"#CED4DA", position:"relative", transition:"background .15s", cursor:"pointer" },
  switchThumb: { width:20, height:20, borderRadius:"50%", background:"#fff", position:"absolute", top:2, left:2, transition:"left .15s", boxShadow:"0 1px 3px rgba(0,0,0,.15)" },
  permItem: { display:"flex", alignItems:"center", gap:8, padding:"8px 12px", borderRadius:8, cursor:"pointer" },
  overlay: { position:"fixed", inset:0, background:"rgba(0,0,0,.4)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 },
  dialog: { background:"#fff", borderRadius:12, boxShadow:"0 8px 32px rgba(0,0,0,.12)", maxWidth:520, width:"calc(100% - 32px)", maxHeight:"90vh", display:"flex", flexDirection:"column" },
  dialogHeader: { display:"flex", alignItems:"center", justifyContent:"space-between", padding:"16px 24px", borderBottom:"1px solid #EFF1F3" },
  dialogClose: { width:32, height:32, display:"flex", alignItems:"center", justifyContent:"center", border:"none", background:"transparent", cursor:"pointer", color:"#8B949C", borderRadius:6 },
  dialogBody: { padding:24, overflowY:"auto", flex:1 },
  dialogFooter: { display:"flex", alignItems:"center", justifyContent:"flex-end", gap:12, padding:"16px 24px", borderTop:"1px solid #EFF1F3" },
  textarea: { width:"100%", border:"1px solid #CED4DA", borderRadius:8, padding:"14px 12px", fontFamily:"inherit", fontSize:".875rem", lineHeight:1.5, color:"#13171C", resize:"vertical", outline:"none", transition:"border-color .15s", minHeight:120 },
  uploadArea: { border:"2px dashed #CED4DA", borderRadius:12, padding:"40px 24px", display:"flex", flexDirection:"column", alignItems:"center", gap:12, cursor:"pointer", transition:"border-color .2s, background .2s", background:"#fff" },
  docItem: { display:"flex", alignItems:"center", gap:16, padding:16, border:"1px solid #DEE3E7", borderRadius:8, marginBottom:8, transition:"border-color .15s" },
  docIcon: { width:40, height:40, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, fontSize:".625rem", fontWeight:700, color:"#fff" },
};
