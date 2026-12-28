// ================= DATA, AUTO-MONTH & CATEGORIES =================
const STORAGE_KEY = 'spendflow_data_v1';
const PIN_KEY = 'spendflow_pin_v1';

const CATEGORIES = {
    personal: {
        expense: ['🍔 Food & Snacks', '📱 Recharge & Net', '📚 Study & Books', '🚌 Travel', '🛍️ Shopping', '📦 Other'],
        income: ['💰 Pocket Money', '💼 Work / Freelance', '🎁 Gift / Bonus', '📥 Other Income']
    },
    home: {
        expense: ['🥦 বাজার / Groceries', '⚡ Electric Bill', '🔥 Gas / Fuel', '💊 Medicine', '🏠 House / Bills', '📦 Other'],
        income: ['💵 Home Fund', '💼 Family Income', '📥 Other Income']
    }
};

function getCurrentMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

let currentSection = 'personal';
let selectedMonth = getCurrentMonth(); // অটোমেটিক চলতি মাস সিলেক্ট থাকবে

const monthInput = document.getElementById('monthFilter');
if (monthInput) {
    monthInput.value = selectedMonth;
    monthInput.addEventListener('change', () => {
        selectedMonth = monthInput.value || getCurrentMonth();
        renderUI();
    });
}

function loadData() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
    return {
        personal: { budget: 2000, transactions: [] },
        home: { budget: 15000, transactions: [] }
    };
}

let appData = loadData();

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

// ================= POPULATE CATEGORIES =================
function updateCategoryDropdown() {
    const type = document.querySelector('input[name="txType"]:checked').value;
    const select = document.getElementById('txCategory');
    const list = CATEGORIES[currentSection][type];
    select.innerHTML = list.map(cat => `<option value="${cat}">${cat}</option>`).join('');
}

// ================= RENDER FULL UI (FILTERED BY MONTH) =================
function renderUI() {
    const sec = appData[currentSection];
    const thisMonth = getCurrentMonth();

    // শুধু সিলেক্ট করা মাসের (ডিফল্ট চলতি মাস) হিসাব দেখাবে
    const txs = sec.transactions.filter(t => (t.month || thisMonth) === selectedMonth);

    let income = 0;
    let expense = 0;
    const catTotals = {};

    txs.forEach(t => {
        if (t.type === 'income') {
            income += t.amount;
        } else {
            expense += t.amount;
            catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
        }
    });

    const balance = income - expense;

    document.getElementById('sectionLabel').innerText =
        currentSection === 'personal' ? `PERSONAL (${selectedMonth})` : `HOME / সংসার (${selectedMonth})`;
    document.getElementById('totalBalance').innerText = `₹${balance.toLocaleString('en-IN')}`;
    document.getElementById('totalIncome').innerText = `₹${income.toLocaleString('en-IN')}`;
    document.getElementById('totalExpense').innerText = `₹${expense.toLocaleString('en-IN')}`;

    // Budget Bar
    const budget = sec.budget || 1;
    const pct = Math.round((expense / budget) * 100);
    const bar = document.getElementById('budgetBar');

    document.getElementById('budgetLimitText').innerText = `₹${sec.budget.toLocaleString('en-IN')}`;
    bar.style.width = `${Math.min(pct, 100)}%`;
    bar.classList.remove('warn', 'over');

    if (pct >= 100) {
        bar.classList.add('over');
        document.getElementById('budgetStatus').innerText = `⚠️ ${pct}% used (Budget Crossed!)`;
    } else if (pct >= 80) {
        bar.classList.add('warn');
        document.getElementById('budgetStatus').innerText = `⚡ ${pct}% used (Almost limit)`;
    } else {
        document.getElementById('budgetStatus').innerText = `${pct}% used`;
    }

    // Category Breakdown
    const bdEl = document.getElementById('categoryBreakdown');
    const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

    if (entries.length === 0) {
        bdEl.innerHTML = `<p class="empty-text">No expenses in ${selectedMonth}.</p>`;
    } else {
        bdEl.innerHTML = entries.map(([cat, amt]) => {
            const catPct = Math.round((amt / expense) * 100);
            return `
                <div class="bd-item">
                    <div class="bd-top">
                        <span>${cat}</span>
                        <strong>₹${amt.toLocaleString('en-IN')} (${catPct}%)</strong>
                    </div>
                    <div class="bd-bar-bg">
                        <div class="bd-bar-fill" style="width:${catPct}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Recent History
    const listEl = document.getElementById('txList');
    if (txs.length === 0) {
        listEl.innerHTML = `<li class="empty-text">No entries in ${selectedMonth}.</li>`;
    } else {
        listEl.innerHTML = txs.map(t => `
            <li class="tx-item">
                <div class="tx-left">
                    <span class="tx-title">${t.title}</span>
                    <span class="tx-meta">${t.category} • ${t.date}</span>
                </div>
                <div class="tx-right">
                    <span class="tx-amt ${t.type}">${t.type === 'income' ? '+' : '-'}₹${t.amount.toLocaleString('en-IN')}</span>
                    <button class="del-btn" onclick="deleteTx(${t.id})" title="Delete">✖</button>
                </div>
            </li>
        `).join('');
    }
}

// ================= CORE ACTIONS =================
document.querySelectorAll('.switch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        currentSection = btn.dataset.section;
        document.querySelectorAll('.switch-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        updateCategoryDropdown();
        renderUI();
    });
});

document.querySelectorAll('input[name="txType"]').forEach(radio => {
    radio.addEventListener('change', updateCategoryDropdown);
});

document.getElementById('txForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const type = document.querySelector('input[name="txType"]:checked').value;
    const title = document.getElementById('txTitle').value.trim();
    const amount = parseFloat(document.getElementById('txAmount').value);
    const category = document.getElementById('txCategory').value;

    if (!title || isNaN(amount) || amount <= 0) return;

    const newTx = {
        id: Date.now(),
        type,
        title,
        amount,
        category,
        month: selectedMonth,
        date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
    };

    appData[currentSection].transactions.unshift(newTx);
    saveData();
    renderUI();

    document.getElementById('txTitle').value = '';
    document.getElementById('txAmount').value = '';
});

function deleteTx(id) {
    appData[currentSection].transactions = appData[currentSection].transactions.filter(t => t.id !== id);
    saveData();
    renderUI();
}

document.getElementById('editBudgetBtn').addEventListener('click', () => {
    const current = appData[currentSection].budget;
    const input = prompt(`Enter monthly budget for ${currentSection.toUpperCase()} (₹):`, current);
    const val = parseFloat(input);
    if (!isNaN(val) && val > 0) {
        appData[currentSection].budget = val;
        saveData();
        renderUI();
    }
});

document.getElementById('exportBtn').addEventListener('click', () => {
    const sec = appData[currentSection];
    const thisMonth = getCurrentMonth();
    const txs = sec.transactions.filter(t => (t.month || thisMonth) === selectedMonth);
    const label = currentSection === 'personal' ? 'PERSONAL' : 'HOME / সংসার';
    let inc = 0, exp = 0;
    txs.forEach(t => t.type === 'income' ? inc += t.amount : exp += t.amount);

    const lines = txs.slice(0, 20).map(t =>
        `${t.type === 'income' ? '🟢 +' : '🔴 -'}₹${t.amount} | ${t.title} (${t.date})`
    ).join('\n');

    const report = `📊 SPENDFLOW REPORT (${label} - ${selectedMonth})\n` +
        `━━━━━━━━━━━━━━━\n` +
        `💰 Balance: ₹${inc - exp}\n` +
        `↓ Income: ₹${inc} | ↑ Expense: ₹${exp}\n` +
        `🎯 Budget: ₹${sec.budget}\n` +
        `━━━━━━━━━━━━━━━\n` +
        (lines || 'No transactions.');

    if (navigator.share) {
        navigator.share({ title: 'SpendFlow Report', text: report }).catch(() => {});
    } else if (navigator.clipboard) {
        navigator.clipboard.writeText(report);
        alert('Report copied to clipboard!');
    }
});

// ================= 4-DIGIT PIN APP LOCK =================
let enteredPin = '';

function updatePinDots() {
    const dots = document.querySelectorAll('#pinDots span');
    dots.forEach((d, i) => d.classList.toggle('filled', i < enteredPin.length));
}

function pressPin(num) {
    if (enteredPin.length >= 4) return;
    enteredPin += num;
    updatePinDots();

    if (enteredPin.length === 4) {
        const savedPin = localStorage.getItem(PIN_KEY);
        if (enteredPin === savedPin) {
            document.getElementById('pinOverlay').classList.remove('show');
            enteredPin = '';
            updatePinDots();
        } else {
            document.getElementById('pinMsg').innerText = '❌ Wrong PIN! Try again';
            setTimeout(() => {
                enteredPin = '';
                updatePinDots();
                document.getElementById('pinMsg').innerText = 'Enter 4-digit PIN';
            }, 500);
        }
    }
}

function clearPin() {
    enteredPin = '';
    updatePinDots();
}

function backPin() {
    enteredPin = enteredPin.slice(0, -1);
    updatePinDots();
}

document.getElementById('pinSetBtn').addEventListener('click', () => {
    const savedPin = localStorage.getItem(PIN_KEY);
    const msg = savedPin
        ? 'নতুন 4-digit PIN লিখুন (অথবা লক বন্ধ করতে খালি রেখে OK দিন):'
        : 'অ্যাপ লক করতে 4-digit PIN সেট করুন (যেমন: 1234):';
    const input = prompt(msg, '');
    if (input === null) return;
    const clean = input.trim();
    if (clean === '') {
        localStorage.removeItem(PIN_KEY);
        alert('App Lock বন্ধ করা হয়েছে।');
    } else if (/^\d{4}$/.test(clean)) {
        localStorage.setItem(PIN_KEY, clean);
        alert('4-Digit PIN সেট হয়ে গেছে! পরের বার অ্যাপ খুললেই লক চাইবে।');
    } else {
        alert('দয়া করে ঠিক ৪টি সংখ্যা (যেমন: 1234) দিন।');
    }
});

// অ্যাপ খোলার সময় PIN সেট করা থাকলে লক স্ক্রিন দেখাবে
if (localStorage.getItem(PIN_KEY)) {
    document.getElementById('pinOverlay').classList.add('show');
}

// ================= BACKUP & RESTORE (JSON FILE) =================
document.getElementById('backupBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SpendFlow_Backup_${getCurrentMonth()}.json`;
    a.click();
    URL.revokeObjectURL(url);
});

document.getElementById('restoreBtn').addEventListener('click', () => {
    document.getElementById('restoreFile').click();
});

document.getElementById('restoreFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        try {
            const imported = JSON.parse(ev.target.result);
            if (imported && imported.personal && imported.home) {
                appData = imported;
                saveData();
                renderUI();
                alert('✅ Backup সফলভাবে Restore হয়েছে!');
            } else {
                alert('❌ ভুল ফাইল! সঠিক SpendFlow Backup ফাইল দিন।');
            }
        } catch (err) {
            alert('❌ ফাইল পড়া যায়নি।');
        }
    };
    reader.readAsText(file);
    e.target.value = '';
});

// ================= INIT =================
updateCategoryDropdown();
renderUI();

// বাংলা সংখ্যা (০-৯) অটোমেটিক পরিষ্কার ইংরেজি সংখ্যায় (0-9) দেখানোর ফিক্স
function fixBengaliDigits(str) {
    const map = { '০':'0', '১':'1', '২':'2', '৩':'3', '৪':'4', '৫':'5', '৬':'6', '৭':'7', '৮':'8', '৯':'9' };
    return String(str).replace(/[০-৯]/g, d => map[d]);
}

const _origLoadQDigitFix = loadQuestion;
loadQuestion = function() {
    _origLoadQDigitFix();
    const qEl = document.getElementById('qText');
    if (qEl) qEl.innerText = fixBengaliDigits(qEl.innerText);
    document.querySelectorAll('.opt-btn').forEach(btn => {
        btn.innerText = fixBengaliDigits(btn.innerText);
    });
};
