const $ = (id) => document.getElementById(id);
let factors = {};
let categoryChart = null;
let trendChart = null;

const money = n => Number(n || 0).toFixed(2);
const now = new Date();\nconst today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
$("todayLabel").textContent = new Date().toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"});
$("activityDate").value = today;

async function api(path, options={}) {
  const response = await fetch(path,{headers:{"Content-Type":"application/json"},...options});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function updateActivityOptions() {
  const category = $("category").value;
  const items = factors[category] || {};
  $("activity").innerHTML = Object.keys(items).map(name=>`<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("");
  updateFactorHint();
}
function updateFactorHint() {
  const factor = factors[$("category").value]?.[$("activity").value];
  $("factorHint").textContent = factor ? `Estimated factor: ${factor.factor} kg CO₂e per ${factor.unit}` : "Choose an activity to see its unit.";
}

async function refresh() {
  const [summary, activities, insights] = await Promise.all([
    api("/api/summary"),api("/api/activities"),api("/api/insights")
  ]);
  $("totalEmissions").innerHTML = `${money(summary.total)} <small>kg CO₂e</small>`;\n  updateSimulator(Number(summary.total));
  $("activityCount").textContent = summary.count;
  $("topCategory").textContent = insights.dominant_category === "general" ? "—" : insights.dominant_category[0].toUpperCase()+insights.dominant_category.slice(1);
  renderCategory(summary.categories);
  renderTrend(insights.series);
  $("forecastText").textContent = insights.forecast_7d == null
    ? "Log activities on multiple days to build a useful trend forecast."
    : `Estimated daily emissions in 7 days: ${money(insights.forecast_7d)} kg CO₂e/day. This is a simple trend estimate, not a scientific prediction.`;
  $("recommendations").innerHTML = insights.recommendations.map(t=>`<li>${escapeHtml(t)}</li>`).join("");
  renderRows(activities);
}
function renderCategory(rows) {
  const labels=rows.map(r=>r.category[0].toUpperCase()+r.category.slice(1));
  const values=rows.map(r=>Number(r.total));
  $("chartEmpty").style.display=rows.length?"none":"grid";
  if(categoryChart) categoryChart.destroy();
  categoryChart=new Chart($("categoryChart"),{
    type:"doughnut",
    data:{labels,datasets:[{data:values,backgroundColor:["#277a59","#8dbd9b","#e5b16f","#7798a1"],borderWidth:0,hoverOffset:5}]},
    options:{responsive:true,maintainAspectRatio:false,cutout:"68%",plugins:{legend:{position:"bottom",labels:{usePointStyle:true,boxWidth:7,padding:17,font:{size:10}}}}}
  });
}
function renderTrend(series) {
  if(trendChart) trendChart.destroy();
  trendChart=new Chart($("trendChart"),{
    type:"line",
    data:{labels:series.map(x=>new Date(x.date+"T00:00:00").toLocaleDateString(undefined,{weekday:"short"})),
      datasets:[{data:series.map(x=>x.emissions),borderColor:"#287957",backgroundColor:"rgba(40,121,87,.10)",fill:true,tension:.35,pointRadius:3,pointBackgroundColor:"#287957"}]},
    options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{font:{size:10},color:"#87958b"}},y:{beginAtZero:true,grid:{color:"#edf2ee"},ticks:{font:{size:10},color:"#87958b"}}}}
  });
}
function renderRows(rows) {
  $("activityRows").innerHTML=rows.length?rows.map(r=>`<tr>
    <td>${escapeHtml(r.activity_date)}</td><td><span class="pill">${escapeHtml(r.category)}</span></td>
    <td>${escapeHtml(r.activity)}</td><td>${Number(r.amount)} ${escapeHtml(r.unit)}</td>
    <td class="emission">${money(r.emissions)} kg</td>
    <td><button class="delete-btn" title="Delete activity" data-delete="${r.id}">×</button></td>
  </tr>`).join(""):'<tr><td colspan="6" class="empty-row">No activities yet. Add your first activity above.</td></tr>';
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

$("category").addEventListener("change",updateActivityOptions);
$("activity").addEventListener("change",updateFactorHint);
$("activityForm").addEventListener("submit",async event=>{
  event.preventDefault();
  $("formMessage").textContent="";
  try {
    await api("/api/activities",{method:"POST",body:JSON.stringify({
      category:$("category").value,activity:$("activity").value,
      amount:$("amount").value,date:$("activityDate").value
    })});
    $("amount").value="";
    $("formMessage").style.color="#287957";
    $("formMessage").textContent="Activity added successfully.";
    await refresh();
  } catch(error) {
    $("formMessage").style.color="#b45335";
    $("formMessage").textContent=error.message;
  }
});
$("activityRows").addEventListener("click",async event=>{
  const button=event.target.closest("[data-delete]");
  if(!button)return;
  if(!confirm("Delete this activity?"))return;
  try{await api("/api/activities/"+button.dataset.delete,{method:"DELETE"});await refresh();}
  catch(error){alert(error.message);}
});
$("refreshBtn").addEventListener("click",()=>refresh().catch(e=>alert(e.message)));

(async function start(){
  try {
    factors=await api("/api/factors");
    updateActivityOptions();
    await refresh();
  } catch(error) {
    $("formMessage").textContent="Cannot connect to backend. Start the Flask app and refresh.";
    console.error(error);
  }
})();

function updateSimulator(total=Number(($("totalEmissions").textContent||"0").replace(/[^0-9.]/g,""))||0) {
  const percent=Number($("reductionRange").value||20);
  const saved=total*percent/100;
  $("reductionValue").textContent=percent+"%";
  $("simSaved").textContent=saved.toFixed(3)+" kg";
  $("simTotal").textContent=Math.max(0,total-saved).toFixed(3)+" kg";
}
$("reductionRange").addEventListener("input",()=>updateSimulator());
$("exportBtn").addEventListener("click",async()=>{
  try {
    const rows=await api("/api/activities");
    const columns=["Date","Category","Activity","Amount","Unit","Emissions (kg CO2e)"];
    const csv=[columns,...rows.map(r=>[r.activity_date,r.category,r.activity,r.amount,r.unit,r.emissions])]
      .map(row=>row.map(value=>'"'+String(value??"").replace(/"/g,'""')+'"').join(",")).join("\\r\\n");
    const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");link.href=url;link.download="ecotrack-activities.csv";link.click();URL.revokeObjectURL(url);
  } catch(error) { alert("Could not export activities: "+error.message); }
});
