(function () {
  function computeStats(books) {
    const total = books.length;
    const available = books.filter(b => b.status === "Available").length;
    const issued = books.filter(b => b.status === "Issued").length;
    const today = CC.todayISO();
    const overdue = books.filter(b => b.status === "Issued" && b.dueDate && b.dueDate < today).length;
    return { total, available, issued, overdue };
  }

  function renderAdmin() {
    CC.setPageTitle("Library Management");
    const state = { q: "", category: "" };
    function draw() {
      let books = CCStorage.getAll("books");
      const cats = [...new Set(books.map(b => b.category))];
      if (state.q) {
        const q = state.q.toLowerCase();
        books = books.filter(b => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q));
      }
      if (state.category) books = books.filter(b => b.category === state.category);
      const stats = computeStats(CCStorage.getAll("books"));
      CC.setContent(`
        <div class="page-header"><h2>Library Dashboard</h2><div class="quick-actions"><button class="btn btn-primary" id="add-book-btn">+ Add Book</button></div></div>
        ${`<div class="stats-grid">
          <div class="stat-card"><div class="stat-icon">📚</div><div class="stat-info"><h3>${stats.total}</h3><p>Total Books</p></div></div>
          <div class="stat-card"><div class="stat-icon">✅</div><div class="stat-info"><h3>${stats.available}</h3><p>Available</p></div></div>
          <div class="stat-card"><div class="stat-icon">📤</div><div class="stat-info"><h3>${stats.issued}</h3><p>Issued</p></div></div>
          <div class="stat-card"><div class="stat-icon">⏰</div><div class="stat-info"><h3>${stats.overdue}</h3><p>Overdue</p></div></div>
        </div>`}
        <div class="card section">
          <div class="toolbar">
            <input id="lib-search" placeholder="Search by title or author" value="${CC.escapeHtml(state.q)}">
            <select id="lib-cat"><option value="">All Categories</option>${cats.map(c=>`<option value="${CC.escapeHtml(c)}" ${state.category===c?"selected":""}>${CC.escapeHtml(c)}</option>`).join("")}</select>
          </div>
          <div class="table-wrap"><table><thead><tr><th>ID</th><th>Title</th><th>Author</th><th>Category</th><th>Status</th><th>Issued To</th><th>Due Date</th><th>Actions</th></tr></thead>
            <tbody>${books.map(b => `<tr><td>${CC.escapeHtml(b.id)}</td><td>${CC.escapeHtml(b.title)}</td><td>${CC.escapeHtml(b.author)}</td><td>${CC.escapeHtml(b.category)}</td><td>${CC.statusBadge(b.status)}</td><td>${CC.escapeHtml(b.issuedTo||"-")}</td><td>${b.dueDate?CC.formatDate(b.dueDate):"-"}</td>
              <td class="table-actions">
                <button class="btn btn-sm btn-light" data-view="${b.id}">View</button>
                <button class="btn btn-sm btn-outline" data-edit="${b.id}">Edit</button>
                ${b.status==="Available"?`<button class="btn btn-sm btn-primary" data-issue="${b.id}">Issue</button>`:`<button class="btn btn-sm btn-success" data-return="${b.id}">Return</button>`}
                <button class="btn btn-sm btn-danger" data-del="${b.id}">Delete</button>
              </td></tr>`).join("") || `<tr><td colspan="8">${CC.emptyState("No books found")}</td></tr>`}</tbody></table></div>
        </div>`);
      const libSearch = CC.byId("lib-search"); libSearch.oninput = e => { const pos = e.target.selectionStart; state.q = e.target.value; draw(); const el = CC.byId("lib-search"); if (el) { el.focus(); try { el.setSelectionRange(pos,pos); } catch(_){} } };
      CC.byId("lib-cat").onchange = e => { state.category = e.target.value; draw(); };
      const addBook = CC.byId("add-book-btn"); if (addBook) addBook.onclick = () => openBookForm(null, draw);
      CC.qsa("[data-view]").forEach(b=>b.onclick=()=>viewBook(b.dataset.view));
      CC.qsa("[data-edit]").forEach(b=>b.onclick=()=>openBookForm(b.dataset.edit, draw));
      CC.qsa("[data-issue]").forEach(b=>b.onclick=()=>issueBook(b.dataset.issue, draw));
      CC.qsa("[data-return]").forEach(b=>b.onclick=()=>returnBook(b.dataset.return, draw));
      CC.qsa("[data-del]").forEach(b=>b.onclick=()=>deleteBook(b.dataset.del, draw));
    }
    draw();
  }

  function renderStudent() {
    CC.setPageTitle("Library");
    const user = CCAuth.currentUser();
    const state = { q: "", category: "" };
    function draw() {
      let books = CCStorage.getAll("books");
      const cats = [...new Set(books.map(b => b.category))];
      if (state.q) {
        const q = state.q.toLowerCase();
        books = books.filter(b => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q));
      }
      if (state.category) books = books.filter(b => b.category === state.category);
      const myBooks = CCStorage.getAll("books").filter(b => b.issuedTo === user.studentId);
      CC.setContent(`
        <div class="page-header"><h2>Library Catalogue</h2></div>
        <div class="card section"><div class="card-title">My Issued Books</div>
          <ul class="list">${myBooks.map(b=>`<li class="list-item"><strong>${CC.escapeHtml(b.title)}</strong><div class="tag">Due: ${b.dueDate?CC.formatDate(b.dueDate):"-"} ${b.dueDate && b.dueDate < CC.todayISO() ? CC.badge("Overdue","danger"):""}</div></li>`).join("") || '<li class="muted">No issued books.</li>'}</ul></div>
        <div class="card">
          <div class="toolbar">
            <input id="lib-search" placeholder="Search by title or author" value="${CC.escapeHtml(state.q)}">
            <select id="lib-cat"><option value="">All Categories</option>${cats.map(c=>`<option value="${CC.escapeHtml(c)}" ${state.category===c?"selected":""}>${CC.escapeHtml(c)}</option>`).join("")}</select>
          </div>
          <div class="table-wrap"><table><thead><tr><th>Title</th><th>Author</th><th>Category</th><th>Status</th><th>Due Date</th><th>Action</th></tr></thead>
            <tbody>${books.map(b=>`<tr><td>${CC.escapeHtml(b.title)}</td><td>${CC.escapeHtml(b.author)}</td><td>${CC.escapeHtml(b.category)}</td><td>${CC.statusBadge(b.status)}</td><td>${b.dueDate?CC.formatDate(b.dueDate):"-"}</td>
              <td><button class="btn btn-sm btn-light" data-view="${b.id}">Details</button></td></tr>`).join("") || `<tr><td colspan="6">${CC.emptyState("No books found")}</td></tr>`}</tbody></table></div>
        </div>`);
      const libSearch = CC.byId("lib-search"); libSearch.oninput = e => { const pos = e.target.selectionStart; state.q = e.target.value; draw(); const el = CC.byId("lib-search"); if (el) { el.focus(); try { el.setSelectionRange(pos,pos); } catch(_){} } };
      CC.byId("lib-cat").onchange = e => { state.category = e.target.value; draw(); };
      CC.qsa("[data-view]").forEach(b=>b.onclick=()=>viewBook(b.dataset.view));
    }
    draw();
  }

  function viewBook(id) {
    const b = CCStorage.getById("books", id);
    if (!b) return;
    const issued = b.status === 'Issued';
    const overdue = issued && b.dueDate && b.dueDate < CC.todayISO();
    const body = `
      ${CC.profileHero({
        name: b.title, id: b.id,
        subtitle: `by ${CC.escapeHtml(b.author || 'Unknown')} • ${CC.escapeHtml(b.category || '-')}`,
        badgesHtml: `${CC.statusBadge(b.status || 'Available')} ${overdue ? CC.badge('Overdue','danger') : ''} ${CC.badge('Library','info')}`,
        meta: [
          { label: 'Book ID', value: b.id }, { label: 'ISBN', value: b.isbn || '-' },
          { label: 'Category', value: b.category || '-' }, { label: 'Availability', value: b.status || '-' }
        ],
        iconText: 'BK'
      })}
      <div class="profile-stats">
        ${CC.profileStat('📚', b.category || '-', 'Category')}
        ${CC.profileStat('📌', b.status || '-', 'Status')}
        ${CC.profileStat('👤', b.issuedTo || '—', 'Issued To')}
        ${CC.profileStat('⏰', b.dueDate ? CC.formatDate(b.dueDate) : '—', 'Due Date')}
      </div>
      <div class="info-grid">
        <div class="info-card"><h4>📖 Book Details</h4><div class="kv-list">
          ${CC.kv('Title', b.title)}${CC.kv('Author', b.author)}${CC.kv('Book ID', b.id)}${CC.kv('ISBN', b.isbn)}${CC.kv('Category', b.category)}
        </div></div>
        <div class="info-card"><h4>🔄 Circulation</h4><div class="kv-list">
          ${CC.kv('Status', b.status || 'Available')}${CC.kv('Issued To', b.issuedTo)}${CC.kv('Issue Date', b.issueDate ? CC.formatDate(b.issueDate) : '-')}${CC.kv('Due Date', b.dueDate ? CC.formatDate(b.dueDate) : '-')}${CC.kv('Overdue', overdue ? 'Yes' : (issued ? 'No' : '-'))}
        </div></div>
      </div>`;
    CC.openModal({ title: `Book - ${b.title}`, bodyHtml: body });
  }

  function issueBook(id, refresh) {
    const students = CCStorage.getAll("students");
    CC.openModal({
      title: "Issue Book (Demonstration)",
      bodyHtml: `<form id="issue-form" class="form">
        <div class="form-group"><label>Issue to Student</label><select name="studentId" required>${students.map(s=>`<option value="${s.id}">${CC.escapeHtml(s.id)} - ${CC.escapeHtml(s.name)}</option>`).join("")}</select></div>
        <div class="form-group"><label>Due Date</label><input type="date" name="dueDate" value="${new Date(Date.now()+14*86400000).toISOString().slice(0,10)}" required></div>
      </form>`,
      footerHtml: `<button class="btn btn-outline" id="issue-cancel">Cancel</button><button class="btn btn-primary" id="issue-save">Issue</button>`,
      onMount: (close, root) => {
        root.querySelector("#issue-cancel").onclick = close;
        root.querySelector("#issue-save").onclick = () => {
          const fd = new FormData(root.querySelector("#issue-form"));
          const studentId = fd.get("studentId");
          const dueDate = fd.get("dueDate");
          if (!studentId || !dueDate) { CC.toast("Please fill all fields.", "error"); return; }
          CCStorage.update("books", id, { status: "Issued", issuedTo: studentId, issueDate: CC.todayISO(), dueDate });
          CC.toast("Book issued (demo).", "success"); close(); refresh();
        };
      }
    });
  }

  async function returnBook(id, refresh) {
    const ok = await CC.confirmDialog("Mark this book as returned?");
    if (!ok) return;
    CCStorage.update("books", id, { status: "Available", issuedTo: null, issueDate: null, dueDate: null });
    CC.toast("Book returned (demo).", "success"); refresh();
  }

  function openBookForm(id, refresh) {
    const b = id ? CCStorage.getById("books", id) : null;
    const suggestedId = b ? b.id : (CC.nextId ? CC.nextId('books', 'BK', 3, { start: 1 }) : (CC.uid ? CC.uid("BK") : ("BK" + Date.now())));
    CC.openModal({
      title: b ? "Edit Book" : "Add Book",
      bodyHtml: `<form id="book-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Book ID *</label><input name="id" value="${CC.escapeHtml(b?.id || suggestedId)}" ${b ? "readonly" : ""} required></div>
        <div class="form-group"><label>Title *</label><input name="title" value="${CC.escapeHtml(b?.title || "")}" required></div>
        <div class="form-group"><label>Author *</label><input name="author" value="${CC.escapeHtml(b?.author || "")}" required></div>
        <div class="form-group"><label>Category *</label><input name="category" value="${CC.escapeHtml(b?.category || "")}" required></div>
        <div class="form-group"><label>ISBN</label><input name="isbn" value="${CC.escapeHtml(b?.isbn || "")}"></div>
        <div class="form-group"><label>Status</label><select name="status"><option ${b?.status!=="Issued"?"selected":""}>Available</option><option ${b?.status==="Issued"?"selected":""}>Issued</option></select></div>
      </div><div id="book-err" class="form-error"></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="book-cancel">Cancel</button><button class="btn btn-primary" id="book-save">Save</button>`,
      onMount: (close, root) => {
        root.querySelector("#book-cancel").onclick = close;
        root.querySelector("#book-save").onclick = () => {
          const fd = new FormData(root.querySelector("#book-form"));
          const data = Object.fromEntries(fd.entries());
          if (!data.id || !data.title || !data.author || !data.category) { root.querySelector("#book-err").textContent = "ID, title, author and category are required."; return; }
          if (b) CCStorage.update("books", b.id, data); else CCStorage.add("books", { ...data, issuedTo: null, issueDate: null, dueDate: null });
          CC.toast(b ? "Book updated." : "Book added.", "success"); close(); if (refresh) refresh();
        };
      }
    });
  }

  async function deleteBook(id, refresh) {
    const ok = await CC.confirmDialog("Delete this book record?");
    if (!ok) return;
    CCStorage.remove("books", id);
    CC.toast("Book deleted.", "success");
    if (refresh) refresh();
  }

  window.CCLibrary = { renderAdmin, renderStudent };
})();
