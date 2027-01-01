

document.querySelectorAll("[data-history-days]").forEach(b=>b.onclick=()=>{rangeDays=+b.dataset.historyDays;minutes=1440;document.querySelectorAll("[data-history-days]").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll("[data-min]").forEach(x=>x.classList.toggle("active",+x.dataset.min===1440));render()});initMarketView();initSessionChart();renderArchive();names();load();setInterval(load,15000)
