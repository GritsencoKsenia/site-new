// === Инициализация IndexedDB ===
let db;

const DB_NAME = 'NotesDB';
const DB_VERSION = 1;
const STORE_NAME = 'notes';

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            db = request.result;
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
            }
        };
    });
}

// === Добавление заметки ===
async function addNote(content) {
    if (!content.trim()) return;

    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.add({ content, createdAt: new Date().toISOString() });

    request.onsuccess = () => {
        loadNotes();
    };
    request.onerror = () => alert('Ошибка при сохранении заметки');
}

// === Загрузка всех заметок ===
async function loadNotes() {
    const notesList = document.getElementById('notesList');
    notesList.innerHTML = '';

    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
        const notes = request.result;
        if (notes.length === 0) {
            notesList.innerHTML = `<div class="empty-message">У вас пока нет заметок. Добавьте первую!</div>`;
            return;
        }

        notes.forEach(note => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span class="note-text">${escapeHtml(note.content)}</span>
                <small>${new Date(note.createdAt).toLocaleString()}</small>
                <button class="delete-btn" data-id="${note.id}">Удалить</button>
            `;
            notesList.appendChild(li);
        });

        // Привязываем события удаления
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                deleteNote(parseInt(btn.dataset.id));
            });
        });
    };
}

// === Удаление заметки ===
function deleteNote(id) {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => {
        loadNotes();
    };
}

// === Экспорт в JSON-файл ===
async function exportNotes() {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
        const notes = request.result;
        const blob = new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = 'notes.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        alert('✅ Данные экспортированы в файл notes.json!');
    };
}

// === Импорт из JSON-файла ===
function importNotes() {
    const fileInput = document.getElementById('fileInput');
    fileInput.click();
}

fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file || file.type !== 'application/json') {
        alert('Пожалуйста, выберите файл .json');
        return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
        try {
            const notes = JSON.parse(event.target.result);

            // Очищаем текущую БД
            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            store.clear();

            // Добавляем новые заметки
            notes.forEach(note => {
                store.add(note);
            });

            transaction.oncomplete = () => {
                loadNotes();
                alert('✅ Данные импортированы!');
                fileInput.value = ''; // очищаем input
            };

            transaction.onerror = () => alert('Ошибка при импорте');

        } catch (err) {
            alert('❌ Неверный формат файла. Убедитесь, что это корректный JSON.');
        }
    };
    reader.readAsText(file);
});

// === Экранирование HTML для защиты от XSS ===
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '<',
        '>': '>',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// === Инициализация приложения ===
document.addEventListener('DOMContentLoaded', async () => {
    await openDB();
    loadNotes();

    document.getElementById('addBtn').addEventListener('click', () => {
        const input = document.getElementById('noteInput');
        addNote(input.value);
        input.value = '';
    });

    document.getElementById('exportBtn').addEventListener('click', exportNotes);
    document.getElementById('importBtn').addEventListener('click', importNotes);

    // Поддержка Enter
    document.getElementById('noteInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            document.getElementById('addBtn').click();
        }
    });
});
