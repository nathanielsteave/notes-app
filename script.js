document.addEventListener('DOMContentLoaded', () => {

    // --- 1. Ambil Elemen DOM ---
    const darkModeToggle = document.getElementById('dark-mode-toggle');
    const notesListContainer = document.getElementById('notes-list-items');
    const addNoteBtn = document.getElementById('add-note-btn');
    const notesEditor = document.getElementById('notes-editor');
    const titleInput = document.getElementById('note-title-input');
    const contentInput = document.getElementById('note-content-input');
    const deleteNoteBtn = document.getElementById('delete-note-btn');
    const backBtn = document.getElementById('back-btn');
    const notesList = document.getElementById('notes-list');

    let notes = [];
    let currentNoteId = null;

    // --- 2. Fungsi Pembantu (Utility) ---

    // Fungsi Debounce untuk menunda eksekusi (untuk auto-save)
    function debounce(func, delay) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), delay);
        };
    }

    // --- 3. Logika Dark Mode ---
    darkModeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
        updateDarkModeIcon();
    });

    function loadDarkModePreference() {
        const isDarkMode = localStorage.getItem('darkMode') === 'true';
        if (isDarkMode) {
            document.body.classList.add('dark-mode');
        }
        updateDarkModeIcon();
    }

    function updateDarkModeIcon() {
        const icon = darkModeToggle.querySelector('i');
        if (document.body.classList.contains('dark-mode')) {
            icon.classList.remove('fa-moon');
            icon.classList.add('fa-sun');
        } else {
            icon.classList.remove('fa-sun');
            icon.classList.add('fa-moon');
        }
    }

    // --- 4. Logika Data (Load/Save) ---

    function loadNotes() {
        notes = JSON.parse(localStorage.getItem('notes-app') || '[]');
        // Urutkan catatan, yang terbaru di atas
        notes.sort((a, b) => b.updated - a.updated);
    }

    function saveNotes() {
        localStorage.setItem('notes-app', JSON.stringify(notes));
    }

    // --- 5. Logika Render & UI ---

    // Render daftar catatan di sidebar
    function renderNoteList() {
        notesListContainer.innerHTML = '';
        if (notes.length === 0) {
            notesListContainer.innerHTML = '<p class="empty-list-msg" style="padding: 20px; color: var(--text-light); text-align: center;">No notes yet.</p>';
        }
        
        notes.forEach(note => {
            const item = document.createElement('div');
            item.classList.add('note-list-item');
            item.dataset.id = note.id;

            if (note.id === currentNoteId) {
                item.classList.add('active');
            }

            // Ambil preview konten
            let contentPreview = note.content.substring(0, 40).replace(/\n/g, ' ') + '...';
            if (note.content.length <= 40) {
                 contentPreview = note.content.replace(/\n/g, ' ');
            }
            if (!note.content) {
                contentPreview = "No content yet";
            }
            
            item.innerHTML = `
                <h3>${note.title || 'New Note'}</h3>
                <p>${contentPreview}</p>
            `;
            
            item.addEventListener('click', () => {
                displayNote(note.id);
            });
            
            notesListContainer.appendChild(item);
        });
    }

    // Tampilkan catatan yang dipilih di editor
    function displayNote(id) {
        currentNoteId = id;
        const note = notes.find(n => n.id === id);

        if (note) {
            titleInput.value = note.title;
            contentInput.value = note.content;
            
            // Tampilkan editor
            notesEditor.classList.add('active');
            deleteNoteBtn.style.display = 'block'; // Tampilkan tombol hapus
            
            // Logika Mobile: sembunyikan list, tampilkan editor
            showEditorOnMobile();

            // Update status 'active' di daftar (tanpa render ulang penuh)
            document.querySelectorAll('.note-list-item').forEach(item => {
                item.classList.remove('active');
            });
            // Gunakan querySelector yang aman jika item tidak ada
            const activeItem = document.querySelector(`.note-list-item[data-id="${id}"]`);
            if (activeItem) {
                activeItem.classList.add('active');
            }
        }
    }

    // Sembunyikan editor dan hapus status
    function clearEditor() {
        currentNoteId = null;
        titleInput.value = '';
        contentInput.value = '';
        notesEditor.classList.remove('active');
        deleteNoteBtn.style.display = 'none'; // Sembunyikan tombol hapus
        
        // Logika Mobile: tampilkan list, sembunyikan editor
        showListOnMobile();
        
        // Hapus highlight
        document.querySelectorAll('.note-list-item').forEach(item => {
            item.classList.remove('active');
        });
    }

    // --- 6. Logika CRUD (Create, Read, Update, Delete) ---

    function addNote() {
        const newNote = {
            id: Date.now(),
            title: "New Note",
            content: "",
            updated: Date.now()
        };
        notes.unshift(newNote); // Tambahkan ke awal array
        saveNotes();
        
        // Tampilkan catatan baru
        displayNote(newNote.id);
        
        // Render ulang daftar
        renderNoteList();
        
        // Fokuskan ke judul
        titleInput.focus();
    }

    function deleteNote() {
        if (!currentNoteId) return;
        
        const noteToDelete = notes.find(n => n.id === currentNoteId);
        
        // Konfirmasi
        if (!confirm(`Are you sure you want to delete "${noteToDelete.title || 'New Note'}"?`)) {
            return;
        }

        notes = notes.filter(n => n.id !== currentNoteId);
        saveNotes();
        
        clearEditor();
        renderNoteList();

        // Setelah menghapus, otomatis pilih catatan pertama jika ada
        if (notes.length > 0) {
            displayNote(notes[0].id);
        }
    }

    // Fungsi Auto-save
    function autoSave() {
        if (!currentNoteId) return;
        
        const note = notes.find(n => n.id === currentNoteId);
        if (note) {
            const newTitle = titleInput.value;
            const newContent = contentInput.value;

            if (note.title !== newTitle || note.content !== newContent) {
                note.title = newTitle;
                note.content = newContent;
                note.updated = Date.now();
                
                // Urutkan ulang array
                notes.sort((a, b) => b.updated - a.updated);
                
                saveNotes();
                
                // Update preview di sidebar secara real-time
                realTimePreviewUpdate(currentNoteId, newTitle, newContent);
            }
        }
    }
    
    // Update sidebar tanpa render ulang penuh (agar tidak kehilangan fokus)
    function realTimePreviewUpdate(id, title, content) {
        const itemInList = document.querySelector(`.note-list-item[data-id="${id}"]`);
        if (itemInList) {
            itemInList.querySelector('h3').textContent = title || 'New Note';
            
            let contentPreview = content.substring(0, 40).replace(/\n/g, ' ') + '...';
            if (content.length <= 40) {
                 contentPreview = content.replace(/\n/g, ' ');
            }
             if (!content) {
                contentPreview = "No content yet";
            }
            itemInList.querySelector('p').textContent = contentPreview;
            
            // Pindahkan ke atas jika ini adalah pembaruan pertama
            if (notesListContainer.firstChild !== itemInList) {
                notesListContainer.prepend(itemInList);
            }
        }
    }

    // --- 7. Logika Mobile (Navigasi) ---
    function showEditorOnMobile() {
        if (window.innerWidth <= 768) {
            notesEditor.classList.add('active');
            notesList.style.display = 'none';
        }
    }
    
    function showListOnMobile() {
        if (window.innerWidth <= 768) {
            notesEditor.classList.remove('active');
            notesList.style.display = 'flex';
        }
    }

    // --- 8. Inisialisasi & Event Listeners ---
    
    // Buat versi debounced dari autoSave
    const debouncedAutoSave = debounce(autoSave, 500); // Simpan 500ms setelah user berhenti mengetik

    // Tombol utama
    addNoteBtn.addEventListener('click', addNote);
    deleteNoteBtn.addEventListener('click', deleteNote);
    backBtn.addEventListener('click', () => {
        clearEditor();
        renderNoteList(); // Render ulang untuk menghapus 'active'
    });

    // Auto-save listeners
    titleInput.addEventListener('input', debouncedAutoSave);
    contentInput.addEventListener('input', debouncedAutoSave);

    // Inisialisasi Aplikasi
    loadDarkModePreference();
    loadNotes();
    renderNoteList();
    
    // Tampilkan editor jika ada catatan
    if (notes.length > 0) {
        displayNote(notes[0].id);
    } else {
        clearEditor(); // Sembunyikan editor jika tidak ada catatan
    }

});