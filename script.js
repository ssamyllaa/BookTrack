

/* =========================
  ESTADO GLOBAL
========================= */


let books = JSON.parse(localStorage.getItem('books')) || [];
let filter = 'todos';
let pdfDoc = null;
let currentPage = 1;
let currentBookId = null;
let readingChart = null;


/* =========================
  INICIALIZAÇÃO
========================= */


document.addEventListener("DOMContentLoaded", () => {


   // Splash botão entrar
   const splashBtn = document.getElementById("enterApp");
   if (splashBtn) {
       splashBtn.addEventListener("click", () => {
           document.getElementById("splash").classList.add("hide");
       });
   }


   // Restaurar dark mode
   if (localStorage.getItem("darkMode") === "true") {
       document.body.classList.add("dark");
   }


   // Nota só para livro lido
   document.getElementById("status").addEventListener("change", function () {
       const notaSelect = document.getElementById("nota");
       if (this.value === "lido") {
           notaSelect.disabled = false;
       } else {
           notaSelect.disabled = true;
           notaSelect.value = "";
       }
   });


   render();
});


/* =========================
  SALVAR
========================= */


function save() {
   localStorage.setItem('books', JSON.stringify(books));
   updateStreak();
   render();
}


/* =========================
  FILTRO
========================= */


function setFilter(f) {
   filter = f;
   render();
}


/* =========================
  DARK MODE
========================= */


function toggleDarkMode() {
   document.body.classList.toggle('dark');
   localStorage.setItem("darkMode",
       document.body.classList.contains("dark"));
}


/* =========================
  ADICIONAR LIVRO
========================= */


function addBook() {


   const titulo = document.getElementById('titulo').value.trim();
   const autor = document.getElementById('autor').value.trim();
   const descricao = document.getElementById('descricao').value.trim();
   const status = document.getElementById('status').value;
   const nota = document.getElementById('nota').value;
   const meta = document.getElementById('meta').value;
   const file = document.getElementById('pdfFile').files[0];


   if (!titulo || !file) {
       alert("Preencha o título e selecione um PDF.");
       return;
   }


   const reader = new FileReader();


   reader.onload = function (e) {


       books.push({
           id: Date.now(),
           titulo,
           autor,
           descricao,
           status,
           nota: status === "lido" ? Number(nota) : "",
           meta: Number(meta),
           progress: 0,
           pdf: e.target.result,
           lastRead: null
       });


       save();
       resetForm();
       checkAchievements();
   };


   reader.readAsDataURL(file);
}


/* =========================
  RESET FORM
========================= */


function resetForm() {
   document.getElementById('titulo').value = "";
   document.getElementById('autor').value = "";
   document.getElementById('descricao').value = "";
   document.getElementById('status').value = "quero";
   document.getElementById('nota').value = "";
   document.getElementById('nota').disabled = true;
   document.getElementById('meta').value = "";
   document.getElementById('pdfFile').value = "";
}


/* =========================
  RENDER
========================= */


function render() {


   const container = document.getElementById("books");
   container.innerHTML = "";


   let filtered = filter === "todos"
       ? books
       : books.filter(b => b.status === filter);


   document.getElementById("total").innerText = books.length;
   document.getElementById("lidos").innerText =
       books.filter(b => b.status === "lido").length;
   document.getElementById("lendo").innerText =
       books.filter(b => b.status === "lendo").length;


   filtered.forEach(book => {


       const card = document.createElement("div");
       card.className = "card";


       card.innerHTML = `
           <h3>${book.titulo}</h3>
           <p>${book.autor || ""}</p>
           <p>${book.nota ? "⭐".repeat(book.nota) : ""}</p>


           <div class="progress">
               <div style="width:${book.progress}%"></div>
           </div>


           <button onclick="openReader(${book.id})">Ler</button>
       `;


       container.appendChild(card);
   });


   updateMeta();
   updateChart();
}


/* =========================
  META
========================= */


function updateMeta() {


   const metaTotal = books.reduce((acc, b) => acc + (b.meta || 0), 0);
   const lidos = books.filter(b => b.status === "lido").length;
   const percent = metaTotal
       ? Math.min(100, Math.round((lidos / metaTotal) * 100))
       : 0;


   document.getElementById("metaProgress").innerText = percent + "%";
}
/* =========================
  LEITOR PDF CORRIGIDO
========================= */


function openReader(id) {


   const book = books.find(b => b.id === id);
   if (!book) return;


   currentBookId = id;


   const pdfData = atob(book.pdf.split(',')[1]);
   const pdfBytes = new Uint8Array([...pdfData].map(c => c.charCodeAt(0)));


   pdfjsLib.getDocument({ data: pdfBytes }).promise.then(pdf => {


       pdfDoc = pdf;
       currentPage = 1;


       document.getElementById("reader").style.display = "flex";


       renderPage();


   }).catch(err => {
       alert("Erro ao abrir o PDF.");
       console.error(err);
   });
}


function renderPage() {


   if (!pdfDoc) return;


   pdfDoc.getPage(currentPage).then(page => {


       const canvas = document.getElementById("pdfCanvas");
       const context = canvas.getContext("2d");


       // ESCALA MELHORADA PARA TABLET
       const scale = 2;


       const viewport = page.getViewport({ scale: scale });


       canvas.width = viewport.width;
       canvas.height = viewport.height;


       const renderContext = {
           canvasContext: context,
           viewport: viewport
       };


       page.render(renderContext);


       updateReadingProgress();
   });
}


function nextPage() {


   if (!pdfDoc) return;


   if (currentPage < pdfDoc.numPages) {
       currentPage++;
       renderPage();
   }
}


function prevPage() {


   if (!pdfDoc) return;


   if (currentPage > 1) {
       currentPage--;
       renderPage();
   }
}


function closeReader() {
   document.getElementById("reader").style.display = "none";
}


/* =========================
  PROGRESSO + STREAK
========================= */


function updateReadingProgress() {


   const book = books.find(b => b.id === currentBookId);
   if (!book) return;


   const percent = Math.round((currentPage / pdfDoc.numPages) * 100);
   book.progress = percent;


   const today = new Date().toDateString();


   if (book.lastRead !== today) {
       book.lastRead = today;
       localStorage.setItem("lastReadingDate", today);
   }


   save();
}


/* =========================
  STREAK
========================= */


function updateStreak() {


   const today = new Date().toDateString();
   let last = localStorage.getItem("lastReadingDate");
   let streak = Number(localStorage.getItem("streak")) || 0;


   if (last === today) {
       streak++;
   }


   localStorage.setItem("streak", streak);
   document.getElementById("streak").innerText = streak;
}


/* =========================
  CONQUISTAS
========================= */


function checkAchievements() {


   const lidos = books.filter(b => b.status === "lido").length;


   if (lidos === 1) alert("🏆 Primeira leitura concluída!");
   if (lidos === 5) alert("🔥 5 livros lidos!");
   if (lidos === 10) alert("👑 10 livros concluídos!");
}


/* =========================
  GRÁFICO REAL
========================= */


function updateChart() {


   const ctx = document.getElementById("readingChart");
   if (!ctx) return;


   const lidos = books.filter(b => b.status === "lido").length;
   const lendo = books.filter(b => b.status === "lendo").length;
   const quero = books.filter(b => b.status === "quero").length;


   if (readingChart) readingChart.destroy();


   readingChart = new Chart(ctx, {
       type: "doughnut",
       data: {
           labels: ["Lidos", "Lendo", "Quero ler"],
           datasets: [{
               data: [lidos, lendo, quero]
           }]
       },
       options: {
           responsive: true,
           plugins: {
               legend: {
                   labels: {
                       color: document.body.classList.contains("dark")
                           ? "#fff"
                           : "#000"
                   }
               }
           }
       }
   });
}
