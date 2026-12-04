const DB_NAME = 'MohDabwanDecorDB';
const DB_VERSION = 1;
const STORE_NAME = 'works';

let db;
let currentCategory = 'all';
let selectedWorkId = null;

const categoryNames = {
  gypsum: 'ديكورات جبسية',
  marble: 'بديل الرخام',
  ceiling: 'أسقف مستعارة',
  lighting: 'نجف وإضاءة'
};

// تهيئة قاعدة البيانات المحلية IndexedDB
function initDB() {
  const request = indexedDB.open(DB_NAME, DB_VERSION);

  request.onupgradeneeded = (e) => {
    db = e.target.result;
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
    }
  };

  request.onsuccess = (e) => {
    db = e.target.result;
    renderGallery();
  };
}

// ضغط الصورة تلقائياً قبل الحفظ لضمان سرعة التصفح وعدم امتلاء ذاكرة الجوال
function compressImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1080;
        const scaleSize = MAX_WIDTH / img.width;
        canvas.width = img.width > MAX_WIDTH ? MAX_WIDTH : img.width;
        canvas.height = img.width > MAX_WIDTH ? img.height * scaleSize : img.height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
    };
  });
}

// حفظ الأعمال الجديدة
document.getElementById('workForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const saveBtn = document.getElementById('saveBtn');
  saveBtn.textContent = 'جاري الحفظ...';
  saveBtn.disabled = true;

  const category = document.getElementById('workCategory').value;
  const title = document.getElementById('workTitle').value.trim() || categoryNames[category];
  const files = document.getElementById('workImages').files;

  for (let file of files) {
    const compressedDataUrl = await compressImage(file);
    await addWorkToDB({
      category,
      title,
      image: compressedDataUrl,
      createdAt: Date.now()
    });
  }

  document.getElementById('workForm').reset();
  document.getElementById('addModal').classList.add('hidden');
  saveBtn.textContent = 'حفظ في المعرض';
  saveBtn.disabled = false;
  renderGallery();
});

function addWorkToDB(work) {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).add(work);
    tx.oncomplete = () => resolve();
  });
}

// عرض الصور حسب القسم المختار
function renderGallery() {
  const grid = document.getElementById('galleryGrid');
  const emptyState = document.getElementById('emptyState');
  grid.innerHTML = '';

  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const request = store.getAll();

  request.onsuccess = () => {
    let works = request.result.reverse();
    if (currentCategory !== 'all') {
      works = works.filter(w => w.category === currentCategory);
    }

    if (works.length === 0) {
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    works.forEach(work => {
      const card = document.createElement('div');
      card.className = 'work-card';
      card.innerHTML = `
        <img src="${work.image}" loading="lazy" alt="${work.title}">
        <div class="work-overlay">
          <span class="cat-tag">${categoryNames[work.category]}</span>
          <p>${work.title}</p>
        </div>
      `;
      card.onclick = () => openLightbox(work);
      grid.appendChild(card);
    });
  };
}

// التبديل بين الأقسام
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelector('.tab.active').classList.remove('active');
    tab.classList.add('active');
    currentCategory = tab.dataset.category;
    renderGallery();
  });
});

// التحكم بالنوافذ
document.getElementById('openAddModalBtn').onclick = () => {
  document.getElementById('addModal').classList.remove('hidden');
};
document.getElementById('closeAddModalBtn').onclick = () => {
  document.getElementById('addModal').classList.add('hidden');
};

function openLightbox(work) {
  selectedWorkId = work.id;
  document.getElementById('lightboxImg').src = work.image;
  document.getElementById('lightboxBadge').textContent = categoryNames[work.category];
  document.getElementById('lightboxTitle').textContent = work.title;
  document.getElementById('lightboxModal').classList.remove('hidden');
}

document.getElementById('closeLightboxBtn').onclick = () => {
  document.getElementById('lightboxModal').classList.add('hidden');
};

document.getElementById('deleteWorkBtn').onclick = () => {
  if (!selectedWorkId) return;
  const tx = db.transaction(STORE_NAME, 'readwrite');
  tx.objectStore(STORE_NAME).delete(selectedWorkId);
  tx.oncomplete = () => {
    document.getElementById('lightboxModal').classList.add('hidden');
    renderGallery();
  };
};

initDB();