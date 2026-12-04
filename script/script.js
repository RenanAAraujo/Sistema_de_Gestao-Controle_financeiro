 // ==================== CONSTANTES & ESTADO ====================
    const STORAGE_TX_KEY = 'financas_pessoais_tx_v10';
    const STORAGE_CARDS_KEY = 'financas_pessoais_cards_v10';
    const STORAGE_PAID_KEY = 'financas_pessoais_paid_invoices_v10';
    const STORAGE_CATEGORIES_KEY = 'financas_pessoais_categories_v10';
    const STORAGE_THEME_KEY = 'financas_pessoais_theme_v10';
    const STORAGE_NAME_KEY = 'financas_pessoais_username_v10';

    const MONTH_NAMES_FULL = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    const MONTH_NAMES_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    const DEFAULT_CATEGORIES = {
      expense: [
        'Faculdade',
        'Moradia',
        'Plano de celular',
        'Internet',
        'Alimentação',
        'Transporte',
        'Roupas',
        'Compras online',
        'Lazer',
        'Saúde',
        'Outros'
      ],
      income: [
        'Salário',
        'Renda Extra',
        '13º terceiro',
        'Freelancer',
        'Outros'
      ]
    };

    let transactions = [];
    let creditCards = [];
    let paidInvoices = {};
    let categoriesState = { expense: [...DEFAULT_CATEGORIES.expense], income: [...DEFAULT_CATEGORIES.income] };
    let userName = '';
    let activeTab = 'overview';
    let activeChartMode = 'payment';
    let highlightedChartSlice = null;
    let mainChartInstance = null;

    let popoverYear = new Date().getFullYear();
    let calViewYear = new Date().getFullYear();
    let calViewMonth = new Date().getMonth();

    // ==================== UTILITÁRIOS DE DATA E MOEDA ====================
    const formatBRL = (val) => {
      return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
    };

    const formatDateBR = (isoDate) => {
      if (!isoDate) return '';
      const [y, m, d] = isoDate.split('-');
      return `${d}/${m}/${y}`;
    };

    const formatMonthLabel = (ym) => {
      if (!ym) return '';
      const [y, m] = ym.split('-');
      return `${MONTH_NAMES_SHORT[parseInt(m, 10) - 1]}/${y}`;
    };

    const formatMonthFullLabel = (ym) => {
      if (!ym) return '';
      const [y, m] = ym.split('-');
      return `${MONTH_NAMES_FULL[parseInt(m, 10) - 1]} de ${y}`;
    };

    const getCurrentYYYYMM = () => {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    };

    function addMonthsToYM(ym, monthsToAdd) {
      const [y, m] = ym.split('-').map(Number);
      const d = new Date(y, m - 1 + monthsToAdd, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }

    function diffMonths(startYM, targetYM) {
      const [y1, m1] = startYM.split('-').map(Number);
      const [y2, m2] = targetYM.split('-').map(Number);
      return (y2 - y1) * 12 + (m2 - m1);
    }

    function calculateFirstBillingYM(purchaseDateISO, cardId) {
      const purchaseYM = purchaseDateISO.slice(0, 7);
      const purchaseDay = parseInt(purchaseDateISO.slice(8, 10), 10);
      const card = creditCards.find(c => c.id === cardId);

      if (!card) return purchaseYM;

      const bestDay = parseInt(card.bestDay, 10);
      if (purchaseDay >= bestDay) {
        return addMonthsToYM(purchaseYM, 1);
      }
      return purchaseYM;
    }

    // ==================== CALENDÁRIO MENSAL OVAL CUSTOMIZADO (HEADER) ====================
    function setSelectedMonth(ym, shouldRender = true) {
      const input = document.getElementById('monthFilter');
      input.value = ym;
      document.getElementById('monthDisplayText').textContent = formatMonthFullLabel(ym);
      popoverYear = parseInt(ym.slice(0, 4), 10);
      renderMonthPopoverGrid();
      if (shouldRender) renderApp();
    }

    function renderMonthPopoverGrid() {
      document.getElementById('popYearLabel').textContent = popoverYear;
      const grid = document.getElementById('popMonthsGrid');
      const selectedYM = document.getElementById('monthFilter').value || getCurrentYYYYMM();
      grid.innerHTML = '';

      MONTH_NAMES_SHORT.forEach((mName, idx) => {
        const mStr = String(idx + 1).padStart(2, '0');
        const ymVal = `${popoverYear}-${mStr}`;
        const isSelected = ymVal === selectedYM;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = mName;
        btn.className = isSelected
          ? 'btn-primary py-1 rounded-full font-bold transition cursor-pointer'
          : 'py-1 rounded-full themed-subtle hover:opacity-80 font-medium transition cursor-pointer';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          setSelectedMonth(ymVal, true);
          document.getElementById('monthPopover').classList.add('hidden');
        });
        grid.appendChild(btn);
      });
    }

    document.getElementById('monthDisplayBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = document.getElementById('monthPopover');
      const currentYM = document.getElementById('monthFilter').value || getCurrentYYYYMM();
      popoverYear = parseInt(currentYM.slice(0, 4), 10);
      renderMonthPopoverGrid();
      pop.classList.toggle('hidden');
      themeDropdown.classList.add('hidden');
      menuDropdown.classList.add('hidden');
    });

    document.getElementById('popPrevYear').addEventListener('click', (e) => {
      e.stopPropagation();
      popoverYear -= 1;
      renderMonthPopoverGrid();
    });

    document.getElementById('popNextYear').addEventListener('click', (e) => {
      e.stopPropagation();
      popoverYear += 1;
      renderMonthPopoverGrid();
    });

    document.getElementById('popCurrentMonthBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      setSelectedMonth(getCurrentYYYYMM(), true);
      document.getElementById('monthPopover').classList.add('hidden');
    });

    document.getElementById('closeMonthPopBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('monthPopover').classList.add('hidden');
    });

    document.getElementById('monthPopover').addEventListener('click', (e) => e.stopPropagation());

    // ==================== CALENDÁRIO DIÁRIO OVAL CUSTOMIZADO (MODAL TRANSAÇÃO) ====================
    function setTransactionDateValue(isoDate) {
      document.getElementById('txDate').value = isoDate;
      document.getElementById('txDateDisplayText').textContent = formatDateBR(isoDate);
      const [y, m] = isoDate.split('-').map(Number);
      calViewYear = y;
      calViewMonth = m - 1;
      updateBillingCyclePreview();
    }

    function renderDailyCalendarGrid() {
      document.getElementById('calMonthYearTitle').textContent = `${MONTH_NAMES_FULL[calViewMonth]} ${calViewYear}`;
      const grid = document.getElementById('calDaysGrid');
      grid.innerHTML = '';

      const selectedISO = document.getElementById('txDate').value;
      const firstWeekday = new Date(calViewYear, calViewMonth, 1).getDay();
      const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();

      for (let i = 0; i < firstWeekday; i++) {
        const empty = document.createElement('span');
        grid.appendChild(empty);
      }

      for (let day = 1; day <= daysInMonth; day++) {
        const iso = `${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isSelected = iso === selectedISO;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = day;
        btn.className = isSelected
          ? 'btn-primary w-8 h-8 rounded-full font-bold mx-auto flex items-center justify-center cursor-pointer'
          : 'w-8 h-8 rounded-full hover:opacity-80 themed-subtle mx-auto flex items-center justify-center cursor-pointer';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          setTransactionDateValue(iso);
          document.getElementById('datePopover').classList.add('hidden');
      document.getElementById('endMonthPopover')?.classList.add('hidden');
        });
        grid.appendChild(btn);
      }
    }

    document.getElementById('txDateDisplayBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = document.getElementById('datePopover');
      const currentISO = document.getElementById('txDate').value || new Date().toISOString().slice(0, 10);
      const [y, m] = currentISO.split('-').map(Number);
      calViewYear = y;
      calViewMonth = m - 1;
      renderDailyCalendarGrid();
      pop.classList.toggle('hidden');
    });

    document.getElementById('calPrevMonth').addEventListener('click', (e) => {
      e.stopPropagation();
      calViewMonth -= 1;
      if (calViewMonth < 0) {
        calViewMonth = 11;
        calViewYear -= 1;
      }
      renderDailyCalendarGrid();
    });

    document.getElementById('calNextMonth').addEventListener('click', (e) => {
      e.stopPropagation();
      calViewMonth += 1;
      if (calViewMonth > 11) {
        calViewMonth = 0;
        calViewYear += 1;
      }
      renderDailyCalendarGrid();
    });

    document.getElementById('calTodayBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      const todayISO = new Date().toISOString().slice(0, 10);
      setTransactionDateValue(todayISO);
      closeAllModalPickers();
      closeAllFilterPickers();
    });

    document.getElementById('closeDatePopBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      closeAllModalPickers();
      closeAllFilterPickers();
    });

    document.getElementById('datePopover').addEventListener('click', (e) => e.stopPropagation());


    // ==================== POPOVER ARREDONDADO DE MÊS DE ENCERRAMENTO ====================
    let endPopYear = new Date().getFullYear();

    function setEndMonthValue(ym) {
      const endInput = document.getElementById('txEndMonth');
      const textEl = document.getElementById('txEndMonthText');
      if (endInput) endInput.value = ym || '';
      if (textEl) {
        textEl.textContent = ym ? formatMonthFullLabel(ym) : 'Sem mês de encerramento';
      }
      if (ym) {
        endPopYear = parseInt(ym.slice(0, 4), 10);
      }
      renderEndMonthPopoverGrid();
    }

    function renderEndMonthPopoverGrid() {
      const yearLabel = document.getElementById('endPopYearLabel');
      const grid = document.getElementById('endPopMonthsGrid');
      const selectedYM = document.getElementById('txEndMonth')?.value || '';
      if (!yearLabel || !grid) return;

      yearLabel.textContent = endPopYear;
      grid.innerHTML = '';

      MONTH_NAMES_SHORT.forEach((mName, idx) => {
        const mStr = String(idx + 1).padStart(2, '0');
        const ymVal = `${endPopYear}-${mStr}`;
        const isSelected = ymVal === selectedYM;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = mName;
        btn.className = isSelected
          ? 'btn-primary py-1 rounded-full font-bold transition cursor-pointer'
          : 'py-1 rounded-full themed-subtle hover:opacity-80 font-medium transition cursor-pointer';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          setEndMonthValue(ymVal);
          document.getElementById('endMonthPopover')?.classList.add('hidden');
        });
        grid.appendChild(btn);
      });
    }

    document.getElementById('txEndMonthBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = document.getElementById('endMonthPopover');
      const currentYM = document.getElementById('txEndMonth')?.value || document.getElementById('monthFilter')?.value || getCurrentYYYYMM();
      endPopYear = parseInt(currentYM.slice(0, 4), 10);
      renderEndMonthPopoverGrid();
      const wasHidden = pop ? pop.classList.contains('hidden') : true;
      closeAllModalPickers('endMonthPopover');
      if (pop) {
        if (wasHidden) pop.classList.remove('hidden');
        else pop.classList.add('hidden');
      }
    });

    document.getElementById('endPopPrevYear')?.addEventListener('click', (e) => {
      e.stopPropagation();
      endPopYear -= 1;
      renderEndMonthPopoverGrid();
    });

    document.getElementById('endPopNextYear')?.addEventListener('click', (e) => {
      e.stopPropagation();
      endPopYear += 1;
      renderEndMonthPopoverGrid();
    });

    document.getElementById('endPopClearBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      setEndMonthValue('');
      document.getElementById('endMonthPopover')?.classList.add('hidden');
    });

    document.getElementById('closeEndMonthPopBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('endMonthPopover')?.classList.add('hidden');
    });

    document.getElementById('clearEndMonthBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      setEndMonthValue('');
    });

    document.getElementById('endMonthPopover')?.addEventListener('click', (e) => e.stopPropagation());

    // ==================== FEEDBACK DE SALVAMENTO ====================
    let toastTimer = null;
    function showSaveToast(message = 'Alterações salvas!') {
      const toast = document.getElementById('saveToast');
      const msgEl = document.getElementById('saveToastMsg');
      msgEl.textContent = message;
      toast.classList.remove('hidden');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.add('hidden'), 2400);
    }

    window.saveEverythingWithFeedback = function () {
      saveCards();
      saveTransactions();
      savePaidInvoices();
      saveCategories();
      localStorage.setItem(STORAGE_NAME_KEY, userName);
      showSaveToast('Todas as alterações foram salvas com sucesso!');
    };

    // ==================== NOME DO USUÁRIO & TÍTULO ====================
    function updateHeaderTitle() {
      const currentYear = new Date().getFullYear();
      const displayTitle = userName
        ? `Controle Financeiro de ${userName} de ${currentYear}`
        : `Controle Financeiro de ${currentYear}`;
      document.getElementById('headerTitle').textContent = displayTitle;
      document.title = displayTitle;
    }

    function openUserNameModal(allowCancel = true) {
      const modal = document.getElementById('userNameModal');
      const input = document.getElementById('userNameInput');
      const cancelBtn = document.getElementById('cancelNameModalBtn');
      input.value = userName || '';
      cancelBtn.style.display = allowCancel ? 'inline-block' : 'none';
      modal.classList.remove('hidden');
      setTimeout(() => input.focus(), 50);
    }

    document.getElementById('userNameForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('userNameInput').value.trim();
      if (!val) return;
      userName = val;
      localStorage.setItem(STORAGE_NAME_KEY, userName);
      updateHeaderTitle();
      document.getElementById('userNameModal').classList.add('hidden');
      showSaveToast('Nome salvo!');
    });

    document.getElementById('cancelNameModalBtn').addEventListener('click', () => {
      document.getElementById('userNameModal').classList.add('hidden');
    });
    document.getElementById('editUserNameBtn').addEventListener('click', () => openUserNameModal(true));
    document.getElementById('openNameModalFromMenu').addEventListener('click', () => openUserNameModal(true));

    // ==================== TEMAS ====================
    const DARK_THEMES = new Set([
      'emerald-dark',
      'obsidian-dark',
      'gray-dark',
      'blue-dark',
      'red-dark',
      'purple-dark',
      'yellow-dark',
      'orange-dark',
      'pink-dark'
    ]);

    function applyTheme(themeKey) {
      const html = document.documentElement;
      html.setAttribute('data-theme', themeKey);

      if (DARK_THEMES.has(themeKey)) {
        html.classList.add('dark');
      } else {
        html.classList.remove('dark');
      }

      localStorage.setItem(STORAGE_THEME_KEY, themeKey);

      document.querySelectorAll('.theme-opt').forEach(btn => {
        if (btn.dataset.setTheme === themeKey) {
          btn.classList.add('ring-2', 'font-bold');
          btn.style.borderColor = 'var(--primary)';
        } else {
          btn.classList.remove('ring-2', 'font-bold');
          btn.style.borderColor = 'var(--border-soft)';
        }
      });

      renderApp();
    }

    const themeMenuBtn = document.getElementById('themeMenuBtn');
    const themeDropdown = document.getElementById('themeDropdown');
    themeMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      themeDropdown.classList.toggle('hidden');
      document.getElementById('menuDropdown').classList.add('hidden');
      document.getElementById('monthPopover').classList.add('hidden');
    });

    document.querySelectorAll('.theme-opt').forEach(btn => {
      btn.addEventListener('click', () => {
        applyTheme(btn.dataset.setTheme);
        themeDropdown.classList.add('hidden');
        showSaveToast('Tema aplicado e salvo!');
      });
    });

    // ==================== DADOS INICIAIS (SEED) ====================
    function getSeedCards() {
      return [
        { id: 'card-1', name: 'Nubank', bestDay: 3, dueDay: 10, limit: 3500, icon: '' },
        { id: 'card-2', name: 'Inter', bestDay: 15, dueDay: 22, limit: 2000, icon: '' }
      ];
    }

    function getSeedTransactions() {
      const ym = getCurrentYYYYMM();
      return [
        {
          id: 'seed-1',
          description: 'Salário Mensal',
          amount: 3500.00,
          date: `${ym}-05`,
          type: 'income',
          category: 'Salário',
          payment: '',
          cardId: '',
          installments: 1,
          isFixed: true
        },
        {
          id: 'seed-2',
          description: 'Mensalidade Faculdade',
          amount: 689.90,
          date: `${ym}-10`,
          type: 'expense',
          category: 'Faculdade',
          payment: 'Pix',
          cardId: 'card-1',
          installments: 1,
          isFixed: true
        },
        {
          id: 'seed-3',
          description: 'Internet Fibra Casa',
          amount: 119.90,
          date: `${ym}-02`,
          type: 'expense',
          category: 'Internet',
          payment: 'Cartão de Crédito',
          cardId: 'card-1',
          installments: 1,
          isFixed: true
        },
        {
          id: 'seed-4',
          description: 'Plano de Celular Controle',
          amount: 54.90,
          date: `${ym}-02`,
          type: 'expense',
          category: 'Plano de celular',
          payment: 'Cartão de Crédito',
          cardId: 'card-1',
          installments: 1,
          isFixed: true
        },
        {
          id: 'seed-5',
          description: 'Compra Online (Fone + Capa)',
          amount: 360.00,
          date: `${ym}-01`,
          type: 'expense',
          category: 'Compras online',
          payment: 'Cartão de Crédito',
          cardId: 'card-1',
          installments: 3,
          isFixed: false
        },
        {
          id: 'seed-6',
          description: 'Roupas Loja Departamento',
          amount: 240.00,
          date: `${ym}-16`,
          type: 'expense',
          category: 'Roupas',
          payment: 'Cartão de Crédito',
          cardId: 'card-2',
          installments: 2,
          isFixed: false
        },
        {
          id: 'seed-7',
          description: 'Supermercado',
          amount: 420.00,
          date: `${ym}-08`,
          type: 'expense',
          category: 'Alimentação',
          payment: 'Cartão de Débito',
          cardId: 'card-2',
          installments: 1,
          isFixed: false
        },
        {
          id: 'seed-8',
          description: 'Padaria e Lanches',
          amount: 55.00,
          date: `${ym}-12`,
          type: 'expense',
          category: 'Alimentação',
          payment: 'Dinheiro',
          cardId: '',
          installments: 1,
          isFixed: false
        }
      ];
    }

    function loadAllData() {
      const rawCards = localStorage.getItem(STORAGE_CARDS_KEY);
      const rawTx = localStorage.getItem(STORAGE_TX_KEY);
      const rawPaid = localStorage.getItem(STORAGE_PAID_KEY);
      const rawCats = localStorage.getItem(STORAGE_CATEGORIES_KEY);

      creditCards = rawCards !== null ? JSON.parse(rawCards) : getSeedCards();
      if (rawCards === null) saveCards();

      transactions = rawTx !== null ? JSON.parse(rawTx) : getSeedTransactions();
      if (rawTx === null) saveTransactions();

      paidInvoices = rawPaid !== null ? JSON.parse(rawPaid) : {};

      if (rawCats !== null) {
        categoriesState = JSON.parse(rawCats);
      } else {
        categoriesState = { expense: [...DEFAULT_CATEGORIES.expense], income: [...DEFAULT_CATEGORIES.income] };
        saveCategories();
      }
    }

    function saveCards() { localStorage.setItem(STORAGE_CARDS_KEY, JSON.stringify(creditCards)); }
    function saveTransactions() { localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(transactions)); }
    function savePaidInvoices() { localStorage.setItem(STORAGE_PAID_KEY, JSON.stringify(paidInvoices)); }
    function saveCategories() { localStorage.setItem(STORAGE_CATEGORIES_KEY, JSON.stringify(categoriesState)); }

    // ==================== MOTOR DE COMPETÊNCIA & LIMITE ====================
        function getDisplayDateForMonth(originalISO, targetYM) {
      if (!originalISO || !targetYM) return originalISO || '';
      const parts = originalISO.split('-');
      if (parts.length !== 3) return originalISO;
      const origDay = parseInt(parts[2], 10) || 1;
      const [ty, tm] = targetYM.split('-').map(Number);
      const maxDayInTargetMonth = new Date(ty, tm, 0).getDate();
      const clampedDay = Math.min(Math.max(1, origDay), maxDayInTargetMonth);
      return `${String(ty).padStart(4, '0')}-${String(tm).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
    }

    function getEntriesForMonth(targetYM) {
      const result = [];

      transactions.forEach(tx => {
        const isCreditExpense = tx.type === 'expense' && tx.payment === 'Cartão de Crédito';
        const firstYM = isCreditExpense
          ? calculateFirstBillingYM(tx.date, tx.cardId)
          : tx.date.slice(0, 7);

        const installments = (!tx.isFixed && tx.installments > 1)
          ? parseInt(tx.installments, 10)
          : 1;

        const monthOffset = diffMonths(firstYM, targetYM);

        if (tx.isFixed) {
          const isBeforeEnd = !tx.endMonth || targetYM < tx.endMonth;
          const isSkippedMonth = Array.isArray(tx.skippedMonths) && tx.skippedMonths.includes(targetYM);
          if (monthOffset >= 0 && isBeforeEnd && !isSkippedMonth) {
            result.push({
              ...tx,
              purchaseDate: tx.date,
              date: getDisplayDateForMonth(tx.date, targetYM),
              effectiveAmount: Number(tx.amount),
              installmentLabel: 'Fixo',
              firstBillingYM: firstYM,
              billingYM: targetYM,
              currentInstallment: null
            });
          }
        } else if (installments > 1) {
          if (monthOffset >= 0 && monthOffset < installments) {
            result.push({
              ...tx,
              purchaseDate: tx.date,
              date: getDisplayDateForMonth(tx.date, targetYM),
              effectiveAmount: Number(tx.amount) / installments,
              installmentLabel: `${monthOffset + 1}/${installments}`,
              firstBillingYM: firstYM,
              billingYM: targetYM,
              currentInstallment: monthOffset + 1
            });
          }
        } else {
          if (monthOffset === 0) {
            result.push({
              ...tx,
              purchaseDate: tx.date,
              date: getDisplayDateForMonth(tx.date, targetYM),
              effectiveAmount: Number(tx.amount),
              installmentLabel: 'À vista',
              firstBillingYM: firstYM,
              billingYM: targetYM,
              currentInstallment: 1
            });
          }
        }
      });

      return result.sort((a, b) => b.date.localeCompare(a.date));
    }

    function calculateCardLimitStatus(cardId, referenceYM) {
      const card = creditCards.find(c => c.id === cardId);
      const totalLimit = card ? (Number(card.limit) || 0) : 0;
      let usedLimit = 0;

      transactions.forEach(tx => {
        if (tx.type !== 'expense' || tx.payment !== 'Cartão de Crédito' || tx.cardId !== cardId) return;

        const firstYM = calculateFirstBillingYM(tx.date, cardId);
        const totalAmount = Number(tx.amount) || 0;

        if (tx.isFixed) {
          const isBeforeEnd = !tx.endMonth || referenceYM < tx.endMonth;
          const isSkippedMonth = Array.isArray(tx.skippedMonths) && tx.skippedMonths.includes(referenceYM);
          if (diffMonths(firstYM, referenceYM) >= 0 && isBeforeEnd && !isSkippedMonth) {
            const invoiceKey = `${cardId}_${referenceYM}`;
            if (!paidInvoices[invoiceKey]) {
              usedLimit += totalAmount;
            }
          }
        } else {
          const installments = Math.max(1, parseInt(tx.installments, 10) || 1);
          const installmentAmount = totalAmount / installments;

          for (let i = 0; i < installments; i++) {
            const billingYM = addMonthsToYM(firstYM, i);
            const invoiceKey = `${cardId}_${billingYM}`;
            if (!paidInvoices[invoiceKey]) {
              usedLimit += installmentAmount;
            }
          }
        }
      });

      const availableLimit = totalLimit - usedLimit;
      return { totalLimit, usedLimit, availableLimit };
    }

    window.toggleInvoicePaid = function(cardId, ym) {
      const key = `${cardId}_${ym}`;
      if (paidInvoices[key]) {
        delete paidInvoices[key];
      } else {
        paidInvoices[key] = true;
      }
      savePaidInvoices();
      renderApp();
      showSaveToast(paidInvoices[key] ? 'Fatura marcada como paga! Limite liberado.' : 'Fatura reaberta.');
    };

    // ==================== GRÁFICO ALTERNÁVEL & DESTAQUE AO CLICAR NOS CARDS ====================
    document.querySelectorAll('.chart-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeChartMode = btn.dataset.chartMode;
        document.querySelectorAll('.chart-mode-btn').forEach(b => {
          if (b.dataset.chartMode === activeChartMode) {
            b.className = 'chart-mode-btn btn-primary px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition cursor-pointer text-center';
          } else {
            b.className = 'chart-mode-btn px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition cursor-pointer text-center';
          }
        });
        renderApp();
      });
    });

    window.highlightChartCategory = function(key) {
      if (highlightedChartSlice === key) {
        highlightedChartSlice = null;
      } else {
        highlightedChartSlice = key;
      }

      document.querySelectorAll('.summary-card-interactive').forEach(el => el.classList.remove('summary-card-selected'));
      const clearBtn = document.getElementById('clearHighlightBtn');

      if (highlightedChartSlice) {
        const activeCard = document.getElementById(`summaryCard-${highlightedChartSlice}`);
        if (activeCard) activeCard.classList.add('summary-card-selected');
        clearBtn.classList.remove('hidden');
      } else {
        clearBtn.classList.add('hidden');
      }

      if (highlightedChartSlice === 'fixed' && activeChartMode === 'payment') {
        activeChartMode = 'recurrence';
        document.querySelectorAll('.chart-mode-btn').forEach(b => {
          b.className = b.dataset.chartMode === 'recurrence'
            ? 'chart-mode-btn btn-primary px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition cursor-pointer text-center'
            : 'chart-mode-btn px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition cursor-pointer text-center';
        });
      }

      renderApp();

      if (mainChartInstance && activeChartMode === 'payment') {
        const sliceIndexMap = { cards: 0, pix: 1, cash: 2 };
        const targetIdx = sliceIndexMap[highlightedChartSlice];
        if (targetIdx !== undefined) {
          mainChartInstance.setActiveElements([{ datasetIndex: 0, index: targetIdx }]);
          mainChartInstance.tooltip.setActiveElements([{ datasetIndex: 0, index: targetIdx }], { x: 0, y: 0 });
          mainChartInstance.data.datasets[0].offset = [0, 0, 0].map((_, idx) => idx === targetIdx ? 18 : 0);
          mainChartInstance.data.datasets[0].backgroundColor = [
            targetIdx === 0 ? '#4f46e5' : 'rgba(99, 102, 241, 0.24)',
            targetIdx === 1 ? '#0d9488' : 'rgba(20, 184, 166, 0.24)',
            targetIdx === 2 ? '#d97706' : 'rgba(245, 158, 11, 0.24)'
          ];
          mainChartInstance.update();
        }
      }
    };

    // ==================== RENDERIZAÇÃO GERAL ====================
    function renderApp() {
      const selectedMonth = document.getElementById('monthFilter').value || getCurrentYYYYMM();
      const entries = getEntriesForMonth(selectedMonth);

      renderOverview(entries);
      renderCreditCardsTab(selectedMonth, entries);
      renderStatementTab(entries);
      renderCategoriesTab();
    }

    function formatPaymentLabel(tx) {
      const isIncome = tx.type === 'income';
      const cardObj = creditCards.find(c => c.id === tx.cardId);
      if (isIncome) return 'Entrada / Recebimento';
      if (cardObj && (tx.payment === 'Cartão de Crédito' || tx.payment === 'Cartão de Débito' || tx.payment === 'Pix')) {
        const shortPay = tx.payment === 'Cartão de Crédito' ? 'Crédito' : tx.payment === 'Cartão de Débito' ? 'Débito' : 'Pix';
        return `${shortPay} • ${cardObj.name}${tx.installments > 1 ? ` (${tx.installmentLabel})` : ''}`;
      }
      return tx.payment === 'Dinheiro' ? 'Dinheiro (R$)' : (tx.payment || 'Dinheiro (R$)');
    }

    function renderOverview(entries) {
      const expenses = entries.filter(t => t.type === 'expense');
      const incomes = entries.filter(t => t.type === 'income');

      const totalIncome = incomes.reduce((acc, t) => acc + t.effectiveAmount, 0);
      const totalExpense = expenses.reduce((acc, t) => acc + t.effectiveAmount, 0);
      const balance = totalIncome - totalExpense;

      let creditTotal = 0;
      let debitTotal = 0;
      let pixTotal = 0;
      let cashTotal = 0;

      expenses.forEach(t => {
        if (t.payment === 'Cartão de Crédito') creditTotal += t.effectiveAmount;
        else if (t.payment === 'Cartão de Débito') debitTotal += t.effectiveAmount;
        else if (t.payment === 'Pix') pixTotal += t.effectiveAmount;
        else if (t.payment === 'Dinheiro') cashTotal += t.effectiveAmount;
      });

      const cardsTotal = creditTotal + debitTotal;
      const fixedExpenses = expenses.filter(t => t.isFixed);
      const fixedTotal = fixedExpenses.reduce((acc, t) => acc + t.effectiveAmount, 0);
      const variableTotal = Math.max(0, totalExpense - fixedTotal);

      const balanceEl = document.getElementById('cardBalance');
      balanceEl.textContent = formatBRL(balance);
      balanceEl.className = `text-xl sm:text-2xl font-bold mt-2 break-words ${balance >= 0 ? '' : 'text-rose-500'}`;

      document.getElementById('cardIncome').textContent = formatBRL(totalIncome);
      document.getElementById('cardExpense').textContent = formatBRL(totalExpense);

      document.getElementById('cardCards').textContent = formatBRL(cardsTotal);
      document.getElementById('cardCardsSub').textContent = `Crédito: ${formatBRL(creditTotal)} | Débito: ${formatBRL(debitTotal)}`;

      document.getElementById('cardPix').textContent = formatBRL(pixTotal);
      const pixPct = totalExpense > 0 ? Math.round((pixTotal / totalExpense) * 100) : 0;
      document.getElementById('cardPixPct').textContent = `${pixPct}% das despesas do mês`;

      document.getElementById('cardCash').textContent = formatBRL(cashTotal);
      const cashPct = totalExpense > 0 ? Math.round((cashTotal / totalExpense) * 100) : 0;
      document.getElementById('cardCashPct').textContent = `${cashPct}% das despesas do mês`;

      document.getElementById('cardFixed').textContent = formatBRL(fixedTotal);
      document.getElementById('cardFixedSub').textContent = `${fixedExpenses.length} despesa(s) fixa(s) no mês`;

      renderActiveOverviewChart(expenses, cardsTotal, pixTotal, cashTotal, fixedTotal, variableTotal);

      const tbody = document.getElementById('overviewTableBody');
      const mobileList = document.getElementById('overviewMobileList');
      const emptyEl = document.getElementById('overviewEmptyState');
      tbody.innerHTML = '';
      mobileList.innerHTML = '';

      if (entries.length === 0) {
        emptyEl.classList.remove('hidden');
      } else {
        emptyEl.classList.add('hidden');
        entries.slice(0, 8).forEach(tx => {
          const isIncome = tx.type === 'income';
          const payText = formatPaymentLabel(tx);

          const tr = document.createElement('tr');
          tr.className = 'hover:opacity-90 transition';
          tr.innerHTML = `
            <td class="py-3 px-6 whitespace-nowrap themed-text-muted">${formatDateBR(tx.date)}</td>
            <td class="py-3 px-6 font-medium">${escapeHTML(tx.description)}</td>
            <td class="py-3 px-6 whitespace-nowrap"><span class="text-xs font-medium themed-subtle px-2.5 py-1 rounded-full">${escapeHTML(tx.category)}</span></td>
            <td class="py-3 px-6 whitespace-nowrap text-xs themed-text-muted">${escapeHTML(payText)}</td>
            <td class="py-3 px-6 whitespace-nowrap text-right font-semibold ${isIncome ? 'text-emerald-500' : ''}">${isIncome ? '+ ' : '- '}${formatBRL(tx.effectiveAmount)}</td>
          `;
          tbody.appendChild(tr);

          const mItem = document.createElement('div');
          mItem.className = 'p-4 flex items-center justify-between gap-3';
          mItem.innerHTML = `
            <div class="min-w-0">
              <p class="text-sm font-semibold truncate">${escapeHTML(tx.description)}</p>
              <p class="text-[11px] themed-text-muted mt-0.5">${formatDateBR(tx.date)} • ${escapeHTML(tx.category)}</p>
              <p class="text-[11px] themed-text-muted">${escapeHTML(payText)}</p>
            </div>
            <div class="text-right shrink-0">
              <p class="text-sm font-bold ${isIncome ? 'text-emerald-500' : ''}">${isIncome ? '+ ' : '- '}${formatBRL(tx.effectiveAmount)}</p>
            </div>
          `;
          mobileList.appendChild(mItem);
        });
      }
    }

    function renderActiveOverviewChart(expenses, cardsTotal, pixTotal, cashTotal, fixedTotal, variableTotal) {
      const isDark = document.documentElement.classList.contains('dark');
      const isMobile = window.innerWidth < 640;
      const textColor = isDark ? '#cbd5e1' : '#334155';
      const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
      const borderSlice = getComputedStyle(document.documentElement).getPropertyValue('--bg-surface').trim() || '#ffffff';

      const titleEl = document.getElementById('activeChartTitle');
      const subEl = document.getElementById('activeChartSubtitle');
      const canvas = document.getElementById('mainOverviewChart');
      const emptyMsg = document.getElementById('chartEmptyMsg');

      if (expenses.length === 0) {
        canvas.classList.add('hidden');
        emptyMsg.classList.remove('hidden');
        if (mainChartInstance) mainChartInstance.destroy();
        return;
      }

      canvas.classList.remove('hidden');
      emptyMsg.classList.add('hidden');
      if (mainChartInstance) mainChartInstance.destroy();

      if (activeChartMode === 'payment') {
        titleEl.textContent = 'Despesas por Meio de Pagamento';
        subEl.textContent = 'Clique nos cards acima para destacar uma fatia com nitidez';

        mainChartInstance = new Chart(canvas, {
          type: 'doughnut',
          data: {
            labels: ['Cartões (Créd/Déb)', 'Pix', 'Dinheiro (R$)'],
            datasets: [{
              data: [cardsTotal, pixTotal, cashTotal],
              backgroundColor: ['#6366f1', '#14b8a6', '#f59e0b'],
              borderWidth: 2,
              borderColor: borderSlice,
              hoverOffset: isMobile ? 12 : 20
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            layout: { padding: isMobile ? 6 : 14 },
            plugins: {
              legend: {
                position: 'bottom',
                labels: { color: textColor, usePointStyle: true, padding: isMobile ? 12 : 18, font: { family: 'Inter', size: isMobile ? 11 : 12 } }
              },
              tooltip: {
                callbacks: { label: (ctx) => ` ${ctx.label}: ${formatBRL(ctx.raw)}` }
              }
            }
          }
        });
      } else if (activeChartMode === 'category') {
        titleEl.textContent = 'Gastos por Categoria';
        subEl.textContent = 'Total de despesas distribuídas por categoria no mês';

        const catMap = {};
        expenses.forEach(t => {
          catMap[t.category] = (catMap[t.category] || 0) + t.effectiveAmount;
        });
        const sortedCats = Object.keys(catMap).sort((a, b) => catMap[b] - catMap[a]);

        mainChartInstance = new Chart(canvas, {
          type: 'bar',
          data: {
            labels: sortedCats,
            datasets: [{
              label: 'Total na Categoria',
              data: sortedCats.map(c => catMap[c]),
              backgroundColor: '#6366f1',
              borderRadius: 12
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: { grid: { display: false }, ticks: { color: textColor, font: { family: 'Inter', size: isMobile ? 10 : 11 }, maxRotation: isMobile ? 35 : 0 } },
              y: {
                beginAtZero: true,
                grid: { color: gridColor },
                border: { display: false },
                ticks: { color: textColor, font: { family: 'Inter', size: isMobile ? 10 : 11 }, callback: (v) => 'R$ ' + v }
              }
            },
            plugins: {
              legend: { display: false },
              tooltip: { callbacks: { label: (ctx) => ` ${formatBRL(ctx.raw)}` } }
            }
          }
        });
      } else {
        titleEl.textContent = 'Custos Fixos vs. Variáveis';
        subEl.textContent = 'Comparação entre despesas recorrentes e variáveis no mês';

        mainChartInstance = new Chart(canvas, {
          type: 'doughnut',
          data: {
            labels: ['Custos Fixos (Recorrentes)', 'Gastos Variáveis'],
            datasets: [{
              data: [fixedTotal, variableTotal],
              backgroundColor: ['#2563eb', '#94a3b8'],
              borderWidth: 2,
              borderColor: borderSlice,
              hoverOffset: isMobile ? 12 : 18
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            layout: { padding: isMobile ? 6 : 14 },
            plugins: {
              legend: {
                position: 'bottom',
                labels: { color: textColor, usePointStyle: true, padding: isMobile ? 12 : 18, font: { family: 'Inter', size: isMobile ? 11 : 12 } }
              },
              tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${formatBRL(ctx.raw)}` } }
            }
          }
        });
      }
    }

    // 2. ABA CARTÕES
    function renderCreditCardsTab(selectedMonth, entries) {
      const grid = document.getElementById('creditCardsTrack');
      const counterEl = document.getElementById('cardsCarouselCounter');
      const arrowsEl = document.getElementById('cardsCarouselArrows');
      const filterInput = document.getElementById('cardInvoiceFilter');
      const filterTextEl = document.getElementById('cardInvoiceFilterText');
      const filterListEl = document.getElementById('cardInvoiceFilterOptionsList');
      const currentFilter = filterInput.value || 'all';
      const validCardIds = new Set(['all', ...creditCards.map(c => c.id)]);
      const activeCardFilter = validCardIds.has(currentFilter) ? currentFilter : 'all';
      filterInput.value = activeCardFilter;

      if (filterTextEl) {
        if (activeCardFilter === 'all') {
          filterTextEl.textContent = 'Todos os cartões';
        } else {
          const foundCard = creditCards.find(c => c.id === activeCardFilter);
          filterTextEl.textContent = foundCard ? foundCard.name : 'Todos os cartões';
        }
      }

      if (filterListEl) {
        filterListEl.innerHTML = '';
        const optionsData = [
          { value: 'all', label: 'Todos os cartões' },
          ...creditCards.map(c => ({ value: c.id, label: c.name }))
        ];
        optionsData.forEach(optData => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = optData.label;
          btn.className = optData.value === activeCardFilter
            ? 'w-full text-left btn-primary px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer'
            : 'w-full text-left px-3.5 py-2 rounded-full themed-subtle hover:opacity-80 text-xs font-medium transition cursor-pointer';
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            filterInput.value = optData.value;
            document.getElementById('cardInvoiceFilterPopover')?.classList.add('hidden');
            renderApp();
          });
          filterListEl.appendChild(btn);
        });
      }

      grid.innerHTML = '';
      counterEl.textContent = creditCards.length === 1
        ? '1 cartão / conta cadastrado'
        : `${creditCards.length} cartões / contas cadastrados`;
      arrowsEl.style.opacity = creditCards.length <= 1 ? '0.45' : '1';

      if (creditCards.length === 0) {
        grid.innerHTML = `
          <div class="w-full themed-card border border-dashed rounded-3xl p-8 text-center">
            <p class="text-sm font-medium themed-text-muted">Nenhum cartão ou conta cadastrado.</p>
            <button onclick="openNewCardModal()" type="button" class="mt-3 btn-primary text-xs font-semibold px-4 py-2 rounded-full cursor-pointer">+ Cadastrar Primeiro Cartão / Conta</button>
          </div>
        `;
      } else {
        creditCards.forEach(card => {
          const cardAllMonthEntries = entries.filter(e => e.type === 'expense' && e.cardId === card.id);
          const invoiceTotal = cardAllMonthEntries.reduce((sum, e) => sum + e.effectiveAmount, 0);

          const isPaid = Boolean(paidInvoices[`${card.id}_${selectedMonth}`]);
          const { totalLimit, usedLimit, availableLimit } = calculateCardLimitStatus(card.id, selectedMonth);
          const usedPct = totalLimit > 0 ? Math.min(100, Math.max(0, Math.round((usedLimit / totalLimit) * 100))) : 0;

          const iconHtml = card.icon
            ? `<img src="${escapeHTML(card.icon)}" alt="${escapeHTML(card.name)}" class="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover bg-white/95 p-0.5 shrink-0 shadow-xs">`
            : '';

          const cardDiv = document.createElement('div');
          cardDiv.className = 'card-slide-item wallet-card-surface rounded-3xl p-4 sm:p-5 shadow-md flex flex-col justify-between space-y-4 transition-colors';
          cardDiv.innerHTML = `
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
                ${iconHtml}
                <div class="min-w-0">
                  <span class="text-[10px] sm:text-[11px] uppercase tracking-wider opacity-80 font-semibold block">Cartão / Conta</span>
                  <h3 class="text-base sm:text-lg font-bold truncate">${escapeHTML(card.name)}</h3>
                </div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" title="Clique e segure para alterar posição do cartão" aria-label="Alterar posição do cartão" data-drag-card-index="${creditCards.indexOf(card)}" class="drag-handle-btn w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-xs font-bold transition">⋮⋮</button>
                <button onclick="openEditCardModal('${card.id}')" type="button" title="Editar" aria-label="Editar" class="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-xs cursor-pointer transition">✏️</button>
                <button onclick="deleteCard('${card.id}')" type="button" title="Excluir" aria-label="Excluir" class="w-7 h-7 rounded-full bg-black/20 hover:bg-black/35 flex items-center justify-center text-xs cursor-pointer transition">🗑️</button>
              </div>
            </div>

            <div class="bg-black/15 rounded-2xl p-3 sm:p-3.5 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <p class="text-xs opacity-90">Fatura Créd. ${formatMonthLabel(selectedMonth)}</p>
                  <span class="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${isPaid ? 'bg-emerald-400/25 text-emerald-100' : 'bg-amber-300/25 text-amber-100'}">
                    ${isPaid ? 'Paga' : 'Em aberto'}
                  </span>
                </div>
                <p class="text-lg sm:text-xl font-bold mt-1">${formatBRL(invoiceTotal)}</p>
              </div>

              <label class="flex items-center justify-center gap-2 bg-white/15 hover:bg-white/25 px-3.5 py-2 rounded-full cursor-pointer select-none transition shrink-0">
                <input type="checkbox" ${isPaid ? 'checked' : ''} onchange="toggleInvoicePaid('${card.id}', '${selectedMonth}')" class="w-4 h-4 accent-emerald-400 rounded cursor-pointer">
                <span class="text-xs font-semibold">${isPaid ? 'Paga' : 'Pagar fatura'}</span>
              </label>
            </div>

            ${totalLimit > 0 ? `
              <div class="space-y-1.5">
                <div class="flex items-center justify-between text-xs">
                  <span class="opacity-90">Limite Disponível:</span>
                  <strong class="text-sm">${formatBRL(availableLimit)}</strong>
                </div>
                <div class="w-full h-2 bg-black/25 rounded-full overflow-hidden">
                  <div class="h-full bg-white/85 rounded-full transition-all duration-300" style="width: ${usedPct}%"></div>
                </div>
                <div class="flex justify-between text-[11px] opacity-80">
                  <span>Usado: ${formatBRL(usedLimit)} (${usedPct}%)</span>
                  <span>Total: ${formatBRL(totalLimit)}</span>
                </div>
              </div>
            ` : ''}

            <div class="pt-3 border-t border-white/15 flex items-center justify-between text-xs opacity-90">
              <span>Melhor dia: <strong>Dia ${card.bestDay}</strong></span>
              <span>Vencimento: <strong>Dia ${card.dueDay}</strong></span>
            </div>
          `;
          grid.appendChild(cardDiv);
        });
      }
      attachCardDragListeners();

      const selectedCardFilter = document.getElementById('cardInvoiceFilter').value;
      const creditEntries = entries.filter(e => {
        if (e.type !== 'expense') return false;
        if (selectedCardFilter !== 'all' && e.cardId !== selectedCardFilter) return false;
        return true;
      });

      const tbody = document.getElementById('cardInvoicesTableBody');
      const mobileList = document.getElementById('cardInvoicesMobileList');
      const emptyState = document.getElementById('emptyCardInvoicesState');
      tbody.innerHTML = '';
      mobileList.innerHTML = '';

      if (creditEntries.length === 0) {
        emptyState.classList.remove('hidden');
      } else {
        emptyState.classList.add('hidden');
        creditEntries.forEach(tx => {
          const cardObj = creditCards.find(c => c.id === tx.cardId);
          const cardName = cardObj ? cardObj.name : 'Sem cartão vinculado';

          const basePayName = tx.payment === 'Cartão de Crédito'
            ? 'Crédito'
            : (tx.payment === 'Cartão de Débito' ? 'Débito' : (tx.payment || 'Dinheiro'));
          const shortMethod = tx.isFixed ? `${basePayName} • Fixo` : basePayName;
          const tr = document.createElement('tr');
          tr.className = 'hover:opacity-90 transition';
          tr.innerHTML = `
            <td class="py-3.5 px-6 whitespace-nowrap themed-text-muted">${formatDateBR(tx.date)}</td>
            <td class="py-3.5 px-6 whitespace-nowrap font-medium" style="color: var(--primary-text);">${escapeHTML(cardName)}</td>
            <td class="py-3.5 px-6 whitespace-nowrap"><span class="text-xs font-semibold themed-subtle px-2.5 py-1 rounded-full">${escapeHTML(shortMethod)}</span></td>
            <td class="py-3.5 px-6 font-medium">${escapeHTML(tx.description)}</td>
            <td class="py-3.5 px-6 whitespace-nowrap"><span class="text-xs themed-subtle px-2.5 py-1 rounded-full">${escapeHTML(tx.category)}</span></td>
            <td class="py-3.5 px-6 whitespace-nowrap">
              <span class="text-xs font-medium px-2.5 py-0.5 rounded-full soft-primary-pill">
                ${tx.installmentLabel}
              </span>
            </td>
            <td class="py-3.5 px-6 whitespace-nowrap text-right font-semibold">${formatBRL(tx.effectiveAmount)}</td>
            <td class="py-3.5 px-6 whitespace-nowrap text-right">
              <div class="inline-flex items-center gap-1.5">
                ${tx.isFixed ? `<button onclick="skipFixedTransactionForCurrentMonth('${tx.id}')" type="button" title="Pular este mês (não foi pago por mim)" aria-label="Pular este mês" class="w-7 h-7 rounded-full themed-subtle hover:opacity-80 inline-flex items-center justify-center text-xs cursor-pointer transition">⏭️</button>` : ''}
                <button onclick="openEditModal('${tx.id}')" type="button" title="Editar" aria-label="Editar" class="w-7 h-7 rounded-full themed-subtle hover:opacity-80 inline-flex items-center justify-center text-xs cursor-pointer transition">✏️</button>
                <button onclick="deleteTransaction('${tx.id}')" type="button" title="Excluir" aria-label="Excluir" class="w-7 h-7 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 inline-flex items-center justify-center text-xs cursor-pointer transition">🗑️</button>
              </div>
            </td>
          `;
          tbody.appendChild(tr);

          const mItem = document.createElement('div');
          mItem.className = 'p-4 space-y-2';
          mItem.innerHTML = `
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="text-sm font-semibold truncate">${escapeHTML(tx.description)}</p>
                <p class="text-[11px] themed-text-muted">${escapeHTML(cardName)} • ${escapeHTML(shortMethod)} • ${formatDateBR(tx.date)}</p>
              </div>
              <p class="text-sm font-bold shrink-0">${formatBRL(tx.effectiveAmount)}</p>
            </div>
            <div class="flex items-center justify-between gap-2 pt-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[11px] font-semibold themed-subtle px-2.5 py-0.5 rounded-full">${escapeHTML(shortMethod)}</span>
                <span class="text-[11px] themed-subtle px-2.5 py-0.5 rounded-full">${escapeHTML(tx.category)}</span>
                <span class="text-[11px] soft-primary-pill px-2.5 py-0.5 rounded-full font-medium">${tx.installmentLabel}</span>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                ${tx.isFixed ? `<button onclick="skipFixedTransactionForCurrentMonth('${tx.id}')" type="button" title="Pular este mês (não foi pago por mim)" aria-label="Pular este mês" class="w-7 h-7 rounded-full themed-subtle flex items-center justify-center text-xs cursor-pointer">⏭️</button>` : ''}
                <button onclick="openEditModal('${tx.id}')" type="button" title="Editar" aria-label="Editar" class="w-7 h-7 rounded-full themed-subtle flex items-center justify-center text-xs cursor-pointer">✏️</button>
                <button onclick="deleteTransaction('${tx.id}')" type="button" title="Excluir" aria-label="Excluir" class="w-7 h-7 rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center text-xs cursor-pointer">🗑️</button>
              </div>
            </div>
          `;
          mobileList.appendChild(mItem);
        });
      }
    }

    // 3. ABA EXTRATO
    function normalizeSearchText(str) {
      return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
    }

    function renderStatementTab(entries) {
      const selectedMonth = document.getElementById('monthFilter').value || getCurrentYYYYMM();
      const searchInput = document.getElementById('searchStatementDesc');
      const clearSearchBtn = document.getElementById('clearStatementSearchBtn');
      const rawSearch = searchInput ? searchInput.value : '';
      const normSearch = normalizeSearchText(rawSearch);

      if (clearSearchBtn) {
        if (rawSearch.trim().length > 0) clearSearchBtn.classList.remove('hidden');
        else clearSearchBtn.classList.add('hidden');
      }

      const fPay = document.getElementById('filterPayment').value;
      const fRec = document.getElementById('filterRecurrence').value;
      const fType = document.getElementById('filterType').value;

      const filtered = entries.filter(t => {
        const entryMonth = t.billingYM || t.firstBillingYM || (t.date ? t.date.slice(0, 7) : selectedMonth);
        if (entryMonth !== selectedMonth) return false;
        if (normSearch) {
          const descMatch = normalizeSearchText(t.description).includes(normSearch);
          const catMatch = normalizeSearchText(t.category).includes(normSearch);
          if (!descMatch && !catMatch) return false;
        }
        if (fPay !== 'all') {
          if (fPay === 'Recebimento' && t.type !== 'income') return false;
          if (fPay === 'Cartão' && !(t.type === 'expense' && t.payment.startsWith('Cartão'))) return false;
          if (fPay !== 'Cartão' && fPay !== 'Recebimento' && !(t.type === 'expense' && t.payment === fPay)) return false;
        }
        if (fRec === 'fixed' && !t.isFixed) return false;
        if (fRec === 'installment' && !(t.installments > 1 && !t.isFixed)) return false;
        if (fRec === 'variable' && (t.isFixed || t.installments > 1)) return false;
        if (fType !== 'all' && t.type !== fType) return false;
        return true;
      });

      const tbody = document.getElementById('transactionsTableBody');
      const mobileList = document.getElementById('statementMobileList');
      const emptyState = document.getElementById('emptyTableState');
      tbody.innerHTML = '';
      mobileList.innerHTML = '';

      if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
        return;
      }
      emptyState.classList.add('hidden');

      filtered.forEach(tx => {
        const isIncome = tx.type === 'income';
        const cardObj = creditCards.find(c => c.id === tx.cardId);

        let paymentDisplay = '';
        if (isIncome) {
          paymentDisplay = 'Entrada (Recebimento)';
        } else {
          const suffix = cardObj && (tx.payment === 'Cartão de Crédito' || tx.payment === 'Cartão de Débito' || tx.payment === 'Pix')
            ? ` (${cardObj.name})`
            : '';
          const basePay = tx.payment === 'Dinheiro' ? 'Dinheiro (R$)' : tx.payment;
          paymentDisplay = `${basePay}${suffix}`;
        }

        const conditionBadge = tx.isFixed
          ? `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium soft-primary-pill">Fixo Mensal</span>`
          : tx.installments > 1
            ? `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium themed-subtle">Parcela ${tx.installmentLabel}</span>`
            : `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium themed-subtle themed-text-muted">À vista</span>`;

        const tr = document.createElement('tr');
        tr.className = 'hover:opacity-90 transition';
        tr.innerHTML = `
          <td class="py-3.5 px-6 whitespace-nowrap themed-text-muted">${formatDateBR(tx.date)}</td>
          <td class="py-3.5 px-6 font-medium">${escapeHTML(tx.description)}</td>
          <td class="py-3.5 px-6 whitespace-nowrap"><span class="text-xs font-medium themed-subtle px-2.5 py-1 rounded-full">${escapeHTML(tx.category)}</span></td>
          <td class="py-3.5 px-6 whitespace-nowrap"><span class="text-xs font-medium themed-subtle px-2.5 py-1 rounded-full">${escapeHTML(paymentDisplay)}</span></td>
          <td class="py-3.5 px-6 whitespace-nowrap">${conditionBadge}</td>
          <td class="py-3.5 px-6 whitespace-nowrap text-right font-semibold ${isIncome ? 'text-emerald-500' : ''}">
            ${isIncome ? '+ ' : '- '}${formatBRL(tx.effectiveAmount)}
          </td>
          <td class="py-3.5 px-6 whitespace-nowrap text-right">
            <div class="inline-flex items-center gap-1.5">
              ${tx.isFixed ? `<button onclick="skipFixedTransactionForCurrentMonth('${tx.id}')" type="button" title="Pular este mês (não foi pago por mim)" aria-label="Pular este mês" class="w-7 h-7 rounded-full themed-subtle hover:opacity-80 inline-flex items-center justify-center text-xs cursor-pointer transition">⏭️</button>` : ''}
              <button onclick="openEditModal('${tx.id}')" type="button" title="Editar" aria-label="Editar" class="w-7 h-7 rounded-full themed-subtle hover:opacity-80 inline-flex items-center justify-center text-xs cursor-pointer transition">✏️</button>
              <button onclick="deleteTransaction('${tx.id}')" type="button" title="Excluir" aria-label="Excluir" class="w-7 h-7 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 inline-flex items-center justify-center text-xs cursor-pointer transition">🗑️</button>
            </div>
          </td>
        `;
        tbody.appendChild(tr);

        const mItem = document.createElement('div');
        mItem.className = 'p-4 space-y-2';
        mItem.innerHTML = `
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="text-sm font-semibold truncate">${escapeHTML(tx.description)}</p>
              <p class="text-[11px] themed-text-muted">${formatDateBR(tx.date)} • ${escapeHTML(paymentDisplay)}</p>
            </div>
            <p class="text-sm font-bold shrink-0 ${isIncome ? 'text-emerald-500' : ''}">${isIncome ? '+ ' : '- '}${formatBRL(tx.effectiveAmount)}</p>
          </div>
          <div class="flex items-center justify-between gap-2 pt-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[11px] themed-subtle px-2.5 py-0.5 rounded-full">${escapeHTML(tx.category)}</span>
              ${conditionBadge}
            </div>
            <div class="flex items-center gap-3 shrink-0">
              <button onclick="openEditModal(\'${tx.id}\')" type="button" title="Editar" aria-label="Editar" class="w-7 h-7 rounded-full themed-subtle flex items-center justify-center text-xs cursor-pointer">✏️</button>
              <button onclick="deleteTransaction(\'${tx.id}\')" type="button" title="Excluir" aria-label="Excluir" class="w-7 h-7 rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center text-xs cursor-pointer">🗑️</button>
            </div>
          </div>
        `;
        mobileList.appendChild(mItem);
      });
    }

    // 4. ABA CATEGORIAS
    function renderCategoriesTab() {
      const expList = document.getElementById('expenseCategoryList');
      const incList = document.getElementById('incomeCategoryList');
      document.getElementById('expenseCatCount').textContent = categoriesState.expense.length;
      document.getElementById('incomeCatCount').textContent = categoriesState.income.length;

      expList.innerHTML = '';
      categoriesState.expense.forEach((cat, idx) => {
        const li = document.createElement('li');
        li.className = 'py-3 flex items-center justify-between gap-2';
        li.dataset.catType = 'expense';
        li.dataset.catIndex = String(idx);
        li.innerHTML = `
          <div class="flex items-center gap-2 min-w-0">
            <button type="button" title="Clique e segure para alterar posição" aria-label="Arrastar categoria" data-drag-cat-type="expense" data-drag-cat-index="${idx}" class="drag-handle-btn w-7 h-7 rounded-full themed-subtle flex items-center justify-center text-sm font-bold shrink-0">⋮⋮</button>
            <span class="text-sm font-medium break-words">${escapeHTML(cat)}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button onclick="renameCategory('expense', ${idx})" type="button" title="Editar" aria-label="Editar" class="w-8 h-8 rounded-full themed-subtle hover:opacity-80 flex items-center justify-center text-sm cursor-pointer transition">✏️</button>
            <button onclick="deleteCategory('expense', ${idx})" type="button" title="Excluir" aria-label="Excluir" class="w-8 h-8 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 flex items-center justify-center text-sm cursor-pointer transition">🗑️</button>
          </div>
        `;
        expList.appendChild(li);
      });

      incList.innerHTML = '';
      categoriesState.income.forEach((cat, idx) => {
        const li = document.createElement('li');
        li.className = 'py-3 flex items-center justify-between gap-2';
        li.dataset.catType = 'income';
        li.dataset.catIndex = String(idx);
        li.innerHTML = `
          <div class="flex items-center gap-2 min-w-0">
            <button type="button" title="Clique e segure para alterar posição" aria-label="Arrastar categoria" data-drag-cat-type="income" data-drag-cat-index="${idx}" class="drag-handle-btn w-7 h-7 rounded-full themed-subtle flex items-center justify-center text-sm font-bold shrink-0">⋮⋮</button>
            <span class="text-sm font-medium break-words">${escapeHTML(cat)}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button onclick="renameCategory('income', ${idx})" type="button" title="Editar" aria-label="Editar" class="w-8 h-8 rounded-full themed-subtle hover:opacity-80 flex items-center justify-center text-sm cursor-pointer transition">✏️</button>
            <button onclick="deleteCategory('income', ${idx})" type="button" title="Excluir" aria-label="Excluir" class="w-8 h-8 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 flex items-center justify-center text-sm cursor-pointer transition">🗑️</button>
          </div>
        `;
        incList.appendChild(li);
      });

      attachCategoryDragListeners();
    }

    document.getElementById('addExpenseCatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('newExpenseCatInput');
      const val = input.value.trim();
      if (!val) return;
      if (!categoriesState.expense.some(c => c.toLowerCase() === val.toLowerCase())) {
        categoriesState.expense.push(val);
        saveCategories();
        renderCategoriesTab();
        showSaveToast(`Categoria "${val}" adicionada!`);
      }
      input.value = '';
    });

    document.getElementById('addIncomeCatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('newIncomeCatInput');
      const val = input.value.trim();
      if (!val) return;
      if (!categoriesState.income.some(c => c.toLowerCase() === val.toLowerCase())) {
        categoriesState.income.push(val);
        saveCategories();
        renderCategoriesTab();
        showSaveToast(`Categoria "${val}" adicionada!`);
      }
      input.value = '';
    });

    window.renameCategory = function(type, index) {
      const oldName = categoriesState[type][index];
      const newName = prompt('Digite o novo nome da categoria:', oldName);
      if (!newName || !newName.trim() || newName.trim() === oldName) return;
      const trimmed = newName.trim();
      categoriesState[type][index] = trimmed;

      transactions.forEach(tx => {
        if (tx.type === type && tx.category === oldName) {
          tx.category = trimmed;
        }
      });

      saveCategories();
      saveTransactions();
      renderApp();
      showSaveToast('Categoria renomeada e salva!');
    };

    window.deleteCategory = function(type, index) {
      const target = categoriesState[type][index];
      if (categoriesState[type].length <= 1) {
        alert('É necessário manter pelo menos uma categoria.');
        return;
      }
      if (confirm(`Deseja excluir a categoria "${target}"?`)) {
        categoriesState[type].splice(index, 1);
        saveCategories();
        renderCategoriesTab();
        showSaveToast('Categoria removida!');
      }
    };

    function escapeHTML(str) {
      return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    // ==================== NAVEGAÇÃO ENTRE ABAS ====================
    function switchTab(tabName) {
      activeTab = tabName;
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById(`tab-${tabName}`).classList.remove('hidden');

      document.querySelectorAll('.tab-btn').forEach(btn => {
        if (btn.dataset.tab === tabName) {
          btn.className = 'tab-btn tab-active py-2.5 sm:py-3 px-1 border-b-2 border-transparent font-semibold text-xs sm:text-sm whitespace-nowrap transition cursor-pointer shrink-0';
        } else {
          btn.className = 'tab-btn py-2.5 sm:py-3 px-1 border-b-2 border-transparent themed-text-muted hover:opacity-90 font-medium text-xs sm:text-sm whitespace-nowrap transition cursor-pointer shrink-0';
        }
      });

      renderApp();
    }

    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // ==================== MODAL DE TRANSAÇÃO ====================
    const txModal = document.getElementById('transactionModal');
    const txForm = document.getElementById('transactionForm');
    const txCategorySelect = document.getElementById('txCategory');
    const txPaymentSelect = document.getElementById('txPayment');
    const txDateInput = document.getElementById('txDate');
    const txCardSelect = document.getElementById('txCardId');
    const txInstallmentsSelect = document.getElementById('txInstallments');
    const txAmountInput = document.getElementById('txAmount');
    const txFixedCheckbox = document.getElementById('txFixed');

    const PAYMENT_OPTIONS = [
      { value: 'Cartão de Crédito', label: 'Cartão de Crédito' },
      { value: 'Cartão de Débito', label: 'Cartão de Débito' },
      { value: 'Pix', label: 'Pix' },
      { value: 'Dinheiro', label: 'Dinheiro (R$)' }
    ];

    function closeAllModalPickers(exceptId = null) {
      ['datePopover', 'endMonthPopover', 'categoryPopover', 'paymentPopover', 'cardPickerPopover', 'installmentsPopover'].forEach(pid => {
        if (pid !== exceptId) {
          document.getElementById(pid)?.classList.add('hidden');
        }
      });
    }

    function setTxCategoryValue(cat) {
      txCategorySelect.value = cat || '';
      document.getElementById('txCategoryDisplayText').textContent = cat || 'Selecione...';
    }

    function setTxPaymentValue(pay) {
      const val = pay || 'Cartão de Crédito';
      txPaymentSelect.value = val;
      const found = PAYMENT_OPTIONS.find(p => p.value === val);
      document.getElementById('txPaymentDisplayText').textContent = found ? found.label : val;
    }

    function setTxCardValue(cardId, paymentMethod = null) {
      const pm = paymentMethod || txPaymentSelect.value;
      txCardSelect.value = cardId || '';
      const displayEl = document.getElementById('txCardDisplayText');
      if (!displayEl) return;

      if (creditCards.length === 0) {
        displayEl.textContent = 'Nenhum cartão / conta cadastrado';
        return;
      }
      if (!cardId) {
        displayEl.textContent = (pm === 'Pix' || pm === 'Cartão de Débito')
          ? 'Não especificar conta / cartão'
          : 'Selecione o cartão...';
        return;
      }
      const card = creditCards.find(c => c.id === cardId);
      if (!card) {
        displayEl.textContent = 'Selecione o cartão...';
        return;
      }
      displayEl.textContent = pm === 'Cartão de Crédito'
        ? `${card.name} (Melhor dia: ${card.bestDay} | Venc: ${card.dueDay})`
        : `${card.name}`;
    }

    function setTxInstallmentsValue(count) {
      const num = parseInt(count, 10) || 1;
      txInstallmentsSelect.value = String(num);
      const displayEl = document.getElementById('txInstallmentsDisplayText');
      if (displayEl) {
        displayEl.textContent = num === 1 ? '1x (À vista)' : `${num}x sem juros`;
      }
    }



    function renderInstallmentsOptionsList() {
      const listEl = document.getElementById('txInstallmentsOptionsList');
      if (!listEl) return;
      const currentVal = parseInt(txInstallmentsSelect.value, 10) || 1;
      listEl.innerHTML = '';

      for (let i = 1; i <= 24; i++) {
        const label = i === 1 ? '1x (À vista)' : `${i}x sem juros`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = label;
        btn.className = i === currentVal
          ? 'w-full text-left btn-primary px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer'
          : 'w-full text-left px-3.5 py-2 rounded-full themed-subtle hover:opacity-80 text-xs font-medium transition cursor-pointer';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          setTxInstallmentsValue(i);
          document.getElementById('installmentsPopover')?.classList.add('hidden');
          updateBillingCyclePreview();
        });
        listEl.appendChild(btn);
      }
    }

    function renderPaymentOptionsList() {
      const listEl = document.getElementById('txPaymentOptionsList');
      if (!listEl) return;
      const currentVal = txPaymentSelect.value;
      listEl.innerHTML = '';

      PAYMENT_OPTIONS.forEach(opt => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = opt.label;
        btn.className = opt.value === currentVal
          ? 'w-full text-left btn-primary px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer'
          : 'w-full text-left px-3.5 py-2 rounded-full themed-subtle hover:opacity-80 text-xs font-medium transition cursor-pointer';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          setTxPaymentValue(opt.value);
          document.getElementById('paymentPopover')?.classList.add('hidden');
          updateTransactionModalUI(true);
        });
        listEl.appendChild(btn);
      });
    }

    function populateCategorySelectByType(type, selectedCategory = null) {
      const list = type === 'income' ? categoriesState.income : categoriesState.expense;
      let chosen = selectedCategory && list.includes(selectedCategory)
        ? selectedCategory
        : (list.includes(txCategorySelect.value) ? txCategorySelect.value : (list[0] || ''));

      setTxCategoryValue(chosen);

      const listEl = document.getElementById('txCategoryOptionsList');
      if (!listEl) return;
      listEl.innerHTML = '';

      list.forEach(cat => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = cat;
        btn.className = cat === chosen
          ? 'w-full text-left btn-primary px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer'
          : 'w-full text-left px-3.5 py-2 rounded-full themed-subtle hover:opacity-80 text-xs font-medium transition cursor-pointer';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          setTxCategoryValue(cat);
          document.getElementById('categoryPopover')?.classList.add('hidden');
          populateCategorySelectByType(type, cat);
        });
        listEl.appendChild(btn);
      });
    }

    function populateCardSelectOptions(paymentMethod) {
      const listEl = document.getElementById('txCardOptionsList');
      if (!listEl) return;
      listEl.innerHTML = '';

      if (creditCards.length === 0) {
        setTxCardValue('', paymentMethod);
        const empty = document.createElement('p');
        empty.className = 'text-xs themed-text-muted px-2 py-2 text-center';
        empty.textContent = 'Nenhum cartão / conta cadastrado';
        listEl.appendChild(empty);
        return;
      }

      const items = [];
      if (paymentMethod === 'Pix' || paymentMethod === 'Cartão de Débito') {
        items.push({ id: '', label: 'Não especificar conta / cartão' });
      }
      creditCards.forEach(c => {
        items.push({
          id: c.id,
          label: paymentMethod === 'Cartão de Crédito'
            ? `${c.name} (Melhor dia: ${c.bestDay} | Venc: ${c.dueDay})`
            : `${c.name}`
        });
      });

      const validIds = items.map(it => it.id);
      let currentVal = txCardSelect.value;
      if (!validIds.includes(currentVal)) {
        currentVal = items[0].id;
      }
      setTxCardValue(currentVal, paymentMethod);

      items.forEach(it => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = it.label;
        btn.className = it.id === currentVal
          ? 'w-full text-left btn-primary px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer'
          : 'w-full text-left px-3.5 py-2 rounded-full themed-subtle hover:opacity-80 text-xs font-medium transition cursor-pointer';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          setTxCardValue(it.id, paymentMethod);
          document.getElementById('cardPickerPopover')?.classList.add('hidden');
          populateCardSelectOptions(paymentMethod);
          updateBillingCyclePreview();
        });
        listEl.appendChild(btn);
      });
    }

    document.getElementById('txCategoryDisplayBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const type = document.querySelector('input[name="txType"]:checked').value;
      populateCategorySelectByType(type, txCategorySelect.value);
      const pop = document.getElementById('categoryPopover');
      const wasHidden = pop.classList.contains('hidden');
      closeAllModalPickers('categoryPopover');
      if (wasHidden) pop.classList.remove('hidden');
      else pop.classList.add('hidden');
    });
    document.getElementById('closeCategoryPopBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('categoryPopover')?.classList.add('hidden');
    });
    document.getElementById('categoryPopover')?.addEventListener('click', (e) => e.stopPropagation());

    document.getElementById('txPaymentDisplayBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      renderPaymentOptionsList();
      const pop = document.getElementById('paymentPopover');
      const wasHidden = pop.classList.contains('hidden');
      closeAllModalPickers('paymentPopover');
      if (wasHidden) pop.classList.remove('hidden');
      else pop.classList.add('hidden');
    });
    document.getElementById('closePaymentPopBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('paymentPopover')?.classList.add('hidden');
    });
    document.getElementById('paymentPopover')?.addEventListener('click', (e) => e.stopPropagation());

    document.getElementById('txCardDisplayBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      populateCardSelectOptions(txPaymentSelect.value);
      const pop = document.getElementById('cardPickerPopover');
      const wasHidden = pop.classList.contains('hidden');
      closeAllModalPickers('cardPickerPopover');
      if (wasHidden) pop.classList.remove('hidden');
      else pop.classList.add('hidden');
    });
    document.getElementById('closeCardPickerPopBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('cardPickerPopover')?.classList.add('hidden');
    });
    document.getElementById('cardPickerPopover')?.addEventListener('click', (e) => e.stopPropagation());

    document.getElementById('txInstallmentsDisplayBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (txFixedCheckbox.checked) return;
      renderInstallmentsOptionsList();
      const pop = document.getElementById('installmentsPopover');
      const wasHidden = pop.classList.contains('hidden');
      closeAllModalPickers('installmentsPopover');
      if (wasHidden) pop.classList.remove('hidden');
      else pop.classList.add('hidden');
    });
    document.getElementById('closeInstallmentsPopBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('installmentsPopover')?.classList.add('hidden');
    });
    document.getElementById('installmentsPopover')?.addEventListener('click', (e) => e.stopPropagation());

    function updateTransactionModalUI(preserveCategory = false) {
      const type = document.querySelector('input[name="txType"]:checked').value;
      const currentCat = txCategorySelect.value;
      populateCategorySelectByType(type, preserveCategory ? currentCat : null);

      const catPaymentGrid = document.getElementById('catPaymentGrid');
      const paymentWrapper = document.getElementById('paymentFieldWrapper');
      const cardAccountFields = document.getElementById('cardAccountFields');
      const installmentWrapper = document.getElementById('installmentSelectorWrapper');
      const cardAndInstGrid = document.getElementById('cardAndInstallmentGrid');
      const previewEl = document.getElementById('billingCyclePreview');
      const cardIdLabel = document.getElementById('txCardIdLabel');
      const dateLabel = document.getElementById('txDateLabel');
      const amountLabel = document.getElementById('txAmountLabel');
      const instBtn = document.getElementById('txInstallmentsDisplayBtn');

      if (type === 'income') {
        const fixedOptionsWrapper = document.getElementById('fixedOptionsWrapper');
        const skipMonthLabel = document.getElementById('txSkipCurrentMonthLabel');
        const activeYM = document.getElementById('monthFilter').value || getCurrentYYYYMM();
        if (fixedOptionsWrapper) {
          if (txFixedCheckbox.checked) fixedOptionsWrapper.classList.remove('hidden');
          else fixedOptionsWrapper.classList.add('hidden');
        }
        if (skipMonthLabel) {
          skipMonthLabel.textContent = `Pular ${formatMonthLabel(activeYM)} (não recebido/aplicável neste mês)`;
        }
        paymentWrapper.classList.add('hidden');
        catPaymentGrid.className = 'grid grid-cols-1 gap-3';
        cardAccountFields.classList.add('hidden');
        dateLabel.textContent = 'Data do recebimento';
        amountLabel.textContent = 'Valor Recebido (R$)';
          return;
      }

      paymentWrapper.classList.remove('hidden');
      catPaymentGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';

      const fixedOptionsWrapper = document.getElementById('fixedOptionsWrapper');
      const skipMonthLabel = document.getElementById('txSkipCurrentMonthLabel');
      const activeYM = document.getElementById('monthFilter').value || getCurrentYYYYMM();
      if (fixedOptionsWrapper) {
        if (txFixedCheckbox.checked) fixedOptionsWrapper.classList.remove('hidden');
        else fixedOptionsWrapper.classList.add('hidden');
      }
      if (skipMonthLabel) {
        skipMonthLabel.textContent = `Pular ${formatMonthLabel(activeYM)} (não foi pago por mim)`;
      }

      const rawPayment = (txPaymentSelect.value || 'Cartão de Crédito').trim();
      setTxPaymentValue(rawPayment);
      const normPayment = rawPayment.toLowerCase();
      const isCredit = normPayment === 'cartão de crédito' || normPayment === 'cartao de credito';
      const isDebitOrPix = normPayment === 'cartão de débito' || normPayment === 'cartao de debito' || normPayment === 'pix';

      populateCardSelectOptions(isCredit ? 'Cartão de Crédito' : (normPayment === 'pix' ? 'Pix' : 'Cartão de Débito'));

      if (isCredit) {
        cardAccountFields.classList.remove('hidden');
        installmentWrapper.classList.remove('hidden');
        cardAndInstGrid.className = 'grid grid-cols-1 sm:grid-cols-2 gap-3';
        previewEl.classList.remove('hidden');
        cardIdLabel.textContent = 'Qual Cartão de Crédito?';
        dateLabel.textContent = 'Data da compra';
        amountLabel.textContent = txFixedCheckbox.checked ? 'Valor Mensal (R$)' : 'Valor Total da Compra (R$)';
        if (txFixedCheckbox.checked) {
          setTxInstallmentsValue(1);
          if (instBtn) instBtn.classList.add('opacity-50', 'pointer-events-none');
        } else {
          setTxInstallmentsValue(txInstallmentsSelect.value || 1);
          if (instBtn) instBtn.classList.remove('opacity-50', 'pointer-events-none');
        }
        updateBillingCyclePreview();
      } else if (isDebitOrPix) {
        cardAccountFields.classList.remove('hidden');
        installmentWrapper.classList.add('hidden');
        cardAndInstGrid.className = 'grid grid-cols-1 gap-3';
        previewEl.classList.add('hidden');
        cardIdLabel.textContent = normPayment === 'pix' ? 'De qual conta / banco saiu o Pix?' : 'Qual Cartão de Débito?';
        dateLabel.textContent = 'Data do pagamento';
        amountLabel.textContent = 'Valor (R$)';
      } else {
        cardAccountFields.classList.add('hidden');
        dateLabel.textContent = 'Data do pagamento';
        amountLabel.textContent = 'Valor em Dinheiro (R$)';
      }
    }

    function updateBillingCyclePreview() {
      const previewEl = document.getElementById('billingCyclePreview');
      const dateVal = txDateInput.value;
      const cardId = txCardSelect.value;
      const totalVal = parseFloat(txAmountInput.value) || 0;
      const installments = txFixedCheckbox.checked ? 1 : parseInt(txInstallmentsSelect.value, 10) || 1;

      if (!dateVal) {
        previewEl.textContent = 'Selecione a data da compra para calcular a fatura.';
        return;
      }

      const card = creditCards.find(c => c.id === cardId);
      if (!card) {
        previewEl.innerHTML = 'Cadastre um cartão na aba <strong>Cartões</strong> para calcular o fechamento e limite.';
        return;
      }

      const purchaseYM = dateVal.slice(0, 7);
      const purchaseDay = parseInt(dateVal.slice(8, 10), 10);
      const firstBillingYM = calculateFirstBillingYM(dateVal, cardId);
      const isNextMonth = firstBillingYM !== purchaseYM;
      const installmentValue = installments > 1 ? totalVal / installments : totalVal;

      const timingMsg = isNextMonth
        ? `Compra no dia <strong>${purchaseDay}</strong> (a partir do melhor dia <strong>${card.bestDay}</strong>) &rarr; 1ª cobrança na fatura de <strong>${formatMonthLabel(firstBillingYM)}</strong>.`
        : `Compra no dia <strong>${purchaseDay}</strong> (antes do melhor dia <strong>${card.bestDay}</strong>) &rarr; cobrança na fatura de <strong>${formatMonthLabel(firstBillingYM)}</strong>.`;

      const parcelMsg = installments > 1 && totalVal > 0
        ? `<br>Parcelamento: <strong>${installments}x de ${formatBRL(installmentValue)}</strong> (desconta ${formatBRL(totalVal)} do limite até o pagamento das faturas).`
        : '';

      previewEl.innerHTML = `${timingMsg}${parcelMsg}`;
    }

    document.querySelectorAll('input[name="txType"]').forEach(r => {
      r.addEventListener('change', () => updateTransactionModalUI(false));
    });
    txPaymentSelect.addEventListener('change', () => updateTransactionModalUI(true));
    txPaymentSelect.addEventListener('input', () => updateTransactionModalUI(true));
    document.getElementById('clearEndMonthBtn')?.addEventListener('click', () => {
      setEndMonthValue('');
    });
    ['change', 'input'].forEach(evt => {
      txCardSelect.addEventListener(evt, updateBillingCyclePreview);
      txInstallmentsSelect.addEventListener(evt, () => updateTransactionModalUI(true));
      txAmountInput.addEventListener(evt, updateBillingCyclePreview);
      txFixedCheckbox.addEventListener(evt, () => updateTransactionModalUI(true));
    });

    window.openNewModal = function(defaultPayment = null) {
      txForm.reset();
      document.getElementById('editId').value = '';
      document.getElementById('modalTitle').textContent = 'Nova Transação';
      document.querySelector('input[name="txType"][value="expense"]').checked = true;
      document.getElementById('datePopover').classList.add('hidden');
      document.getElementById('endMonthPopover')?.classList.add('hidden');

      const selectedMonth = document.getElementById('monthFilter').value || getCurrentYYYYMM();
      const today = new Date().toISOString().slice(0, 10);
      const initialDate = today.startsWith(selectedMonth) ? today : `${selectedMonth}-10`;
      setTransactionDateValue(initialDate);

      setTxPaymentValue(defaultPayment || 'Cartão de Crédito');
      setTxInstallmentsValue(1);
      setEndMonthValue('');
      document.getElementById('txSkipCurrentMonth').checked = false;
      closeAllModalPickers();

      updateTransactionModalUI(false);
      txModal.classList.remove('hidden');
    };

    window.openEditModal = function(id) {
      const tx = transactions.find(t => t.id === id);
      if (!tx) return;
      document.getElementById('editId').value = tx.id;
      document.getElementById('modalTitle').textContent = 'Editar Transação';
      document.querySelector(`input[name="txType"][value="${tx.type}"]`).checked = true;
      document.getElementById('txDesc').value = tx.description;
      txAmountInput.value = tx.amount;
      document.getElementById('datePopover').classList.add('hidden');
      document.getElementById('endMonthPopover')?.classList.add('hidden');
      setTransactionDateValue(tx.date);

      if (tx.type === 'expense') {
        setTxPaymentValue(tx.payment || 'Cartão de Crédito');
      }
      const activeYM = document.getElementById('monthFilter').value || getCurrentYYYYMM();
      txFixedCheckbox.checked = Boolean(tx.isFixed);
      setEndMonthValue(tx.endMonth || '');
      document.getElementById('txSkipCurrentMonth').checked = Array.isArray(tx.skippedMonths) && tx.skippedMonths.includes(activeYM);
      setTxInstallmentsValue(tx.installments || 1);
      closeAllModalPickers();

      updateTransactionModalUI(false);
      populateCategorySelectByType(tx.type, tx.category);
      if (tx.cardId) setTxCardValue(tx.cardId, tx.payment);

      txModal.classList.remove('hidden');
    };


    window.skipFixedTransactionForCurrentMonth = function(id) {
      const tx = transactions.find(t => t.id === id);
      if (!tx || !tx.isFixed) return;
      const activeYM = document.getElementById('monthFilter').value || getCurrentYYYYMM();
      if (confirm(`Marcar "${tx.description}" como NÃO pago por mim apenas em ${formatMonthLabel(activeYM)}?\n\nOs outros meses continuarão normais.`)) {
        if (!Array.isArray(tx.skippedMonths)) tx.skippedMonths = [];
        if (!tx.skippedMonths.includes(activeYM)) {
          tx.skippedMonths.push(activeYM);
        }
        saveTransactions();
        renderApp();
        showSaveToast(`Mês ${formatMonthLabel(activeYM)} pulado para "${tx.description}"!`);
      }
    };

    window.deleteTransaction = function(id) {
      const tx = transactions.find(t => t.id === id);
      if (!tx) return;
      if (confirm(`Deseja excluir "${tx.description}"?`)) {
        transactions = transactions.filter(t => t.id !== id);
        saveTransactions();
        renderApp();
        showSaveToast('Lançamento excluído!');
      }
    };

    function closeTxModal() {
      closeAllModalPickers();
      txModal.classList.add('hidden');
    }

    txForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = document.getElementById('editId').value;
      const type = document.querySelector('input[name="txType"]:checked').value;
      const description = document.getElementById('txDesc').value.trim();
      const amount = parseFloat(txAmountInput.value);
      const date = txDateInput.value;
      const category = (txCategorySelect.value || '').trim() || 'Outros';
      const isFixed = txFixedCheckbox.checked;
      const endMonth = isFixed ? (document.getElementById('txEndMonth').value || '') : '';
      const skipCurrent = isFixed && document.getElementById('txSkipCurrentMonth').checked;
      const activeYM = document.getElementById('monthFilter').value || getCurrentYYYYMM();



      let payment = '';
      let cardId = '';
      let installments = 1;

      if (type === 'expense') {
        payment = (txPaymentSelect.value || '').trim() || 'Dinheiro';
        const normPay = payment.toLowerCase();
        if (normPay === 'cartao de credito') payment = 'Cartão de Crédito';
        else if (normPay === 'cartao de debito') payment = 'Cartão de Débito';
        else if (normPay === 'pix') payment = 'Pix';
        else if (normPay === 'dinheiro') payment = 'Dinheiro';

        if (payment === 'Cartão de Crédito' || payment === 'Cartão de Débito' || payment === 'Pix') {
          cardId = txCardSelect.value;
        }
        if (payment === 'Cartão de Crédito' && !isFixed) {
          installments = parseInt(txInstallmentsSelect.value, 10) || 1;
        }
      }

      if (!description || isNaN(amount) || amount <= 0 || !date) return;

      const existingTx = editId ? transactions.find(t => t.id === editId) : null;
      let skippedMonths = (isFixed && existingTx && Array.isArray(existingTx.skippedMonths))
        ? [...existingTx.skippedMonths]
        : [];
      if (isFixed) {
        if (skipCurrent && !skippedMonths.includes(activeYM)) skippedMonths.push(activeYM);
        if (!skipCurrent) skippedMonths = skippedMonths.filter(m => m !== activeYM);
      } else {
        skippedMonths = [];
      }

      const payload = { type, description, amount, date, category, payment, cardId, installments, isFixed, endMonth, skippedMonths };

      if (editId) {
        const idx = transactions.findIndex(t => t.id === editId);
        if (idx !== -1) transactions[idx] = { ...transactions[idx], ...payload };
      } else {
        transactions.push({ id: 'tx-' + Date.now(), ...payload });
        const targetYM = (type === 'expense' && payment === 'Cartão de Crédito')
          ? calculateFirstBillingYM(date, cardId)
          : date.slice(0, 7);
        setSelectedMonth(targetYM, false);
      }

      saveTransactions();
      closeTxModal();
      renderApp();
      showSaveToast('Lançamento salvo!');
    });

    document.getElementById('openModalBtn').addEventListener('click', () => openNewModal());
    document.getElementById('closeModalBtn').addEventListener('click', closeTxModal);
    document.getElementById('cancelModalBtn').addEventListener('click', closeTxModal);
    txModal.addEventListener('click', (e) => { if (e.target === txModal) closeTxModal(); });

    // ==================== MODAL DE CARTÃO / CONTA PIX + ÍCONE ====================
    const cardModal = document.getElementById('cardModal');
    const cardForm = document.getElementById('cardForm');
    const cardIconDataInput = document.getElementById('cardIconData');
    const cardIconUrlInput = document.getElementById('cardIconUrl');
    const cardIconFileInput = document.getElementById('cardIconFile');
    const cardIconPreviewBox = document.getElementById('cardIconPreviewBox');

    function updateCardIconPreview(iconValue) {
      cardIconDataInput.value = iconValue || '';
      if (iconValue) {
        cardIconPreviewBox.innerHTML = `<img src="${escapeHTML(iconValue)}" alt="Ícone" class="w-full h-full object-cover">`;
      } else {
        cardIconPreviewBox.innerHTML = `<span class="text-[11px] themed-text-muted">Sem ícone</span>`;
      }
    }

    cardIconUrlInput.addEventListener('input', () => {
      const url = cardIconUrlInput.value.trim();
      updateCardIconPreview(url);
    });

    cardIconFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(evt) {
        cardIconUrlInput.value = '';
        updateCardIconPreview(evt.target.result);
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('removeCardIconBtn').addEventListener('click', () => {
      cardIconUrlInput.value = '';
      cardIconFileInput.value = '';
      updateCardIconPreview('');
    });

    window.openNewCardModal = function() {
      cardForm.reset();
      document.getElementById('editCardId').value = '';
      document.getElementById('cardModalTitle').textContent = 'Cadastrar Cartão / Conta Pix';
      updateCardIconPreview('');
      cardModal.classList.remove('hidden');
    };

    window.openEditCardModal = function(id) {
      const c = creditCards.find(item => item.id === id);
      if (!c) return;
      document.getElementById('editCardId').value = c.id;
      document.getElementById('cardModalTitle').textContent = 'Editar Cartão / Conta Pix';
      document.getElementById('cardName').value = c.name;
      document.getElementById('cardBestDay').value = c.bestDay;
      document.getElementById('cardDueDay').value = c.dueDay;
      document.getElementById('cardLimit').value = c.limit || 0;
      const existingIcon = c.icon || '';
      cardIconUrlInput.value = existingIcon.startsWith('http') ? existingIcon : '';
      cardIconFileInput.value = '';
      updateCardIconPreview(existingIcon);
      cardModal.classList.remove('hidden');
    };

    window.deleteCard = function(id) {
      const c = creditCards.find(item => item.id === id);
      if (!c) return;
      if (confirm(`Excluir "${c.name}"? Os lançamentos existentes permanecerão no histórico.`)) {
        creditCards = creditCards.filter(item => item.id !== id);
        saveCards();
        renderApp();
        showSaveToast('Cartão / Conta removido!');
      }
    };

    function closeCardModal() {
      cardModal.classList.add('hidden');
    }

    cardForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = document.getElementById('editCardId').value;
      const name = document.getElementById('cardName').value.trim();
      const bestDay = parseInt(document.getElementById('cardBestDay').value, 10) || 1;
      const dueDay = parseInt(document.getElementById('cardDueDay').value, 10) || 10;
      const limit = parseFloat(document.getElementById('cardLimit').value) || 0;
      const icon = cardIconDataInput.value || '';

      if (!name) return;

      if (editId) {
        const idx = creditCards.findIndex(c => c.id === editId);
        if (idx !== -1) creditCards[idx] = { ...creditCards[idx], name, bestDay, dueDay, limit, icon };
      } else {
        creditCards.push({ id: 'card-' + Date.now(), name, bestDay, dueDay, limit, icon });
      }

      saveCards();
      closeCardModal();
      renderApp();
      showSaveToast('Cartão / Conta salvo!');
    });

    document.getElementById('openCardModalBtn').addEventListener('click', openNewCardModal);
    document.getElementById('openCardModalFromMenu').addEventListener('click', openNewCardModal);
    document.getElementById('closeCardModalBtn').addEventListener('click', closeCardModal);
    document.getElementById('cancelCardModalBtn').addEventListener('click', closeCardModal);
    cardModal.addEventListener('click', (e) => { if (e.target === cardModal) closeCardModal(); });

    // ==================== NAVEGAÇÃO DE MESES E MENU ====================
    function shiftMonth(delta) {
      const currentYM = document.getElementById('monthFilter').value || getCurrentYYYYMM();
      setSelectedMonth(addMonthsToYM(currentYM, delta), true);
    }

    document.getElementById('prevMonthBtn').addEventListener('click', () => shiftMonth(-1));
    document.getElementById('nextMonthBtn').addEventListener('click', () => shiftMonth(1));
    const STATEMENT_PAYMENT_OPTS = [
      { value: 'all', label: 'Todos os meios' },
      { value: 'Cartão', label: 'Todos os Cartões' },
      { value: 'Cartão de Crédito', label: 'Cartão de Crédito' },
      { value: 'Cartão de Débito', label: 'Cartão de Débito' },
      { value: 'Pix', label: 'Pix' },
      { value: 'Dinheiro', label: 'Dinheiro' },
      { value: 'Recebimento', label: 'Receitas (Entrada)' }
    ];

    const STATEMENT_RECURRENCE_OPTS = [
      { value: 'all', label: 'Fixo, Parcelado e Variável' },
      { value: 'fixed', label: 'Apenas Fixos / Recorrentes' },
      { value: 'installment', label: 'Apenas Parcelados' },
      { value: 'variable', label: 'Apenas À Vista / Variáveis' }
    ];

    const STATEMENT_TYPE_OPTS = [
      { value: 'all', label: 'Receitas e Despesas' },
      { value: 'expense', label: 'Apenas Despesas' },
      { value: 'income', label: 'Apenas Receitas' }
    ];

    function closeAllFilterPickers(exceptId = null) {
      ['cardInvoiceFilterPopover', 'filterPaymentPopover', 'filterRecurrencePopover', 'filterTypePopover'].forEach(pid => {
        if (pid !== exceptId) {
          document.getElementById(pid)?.classList.add('hidden');
        }
      });
    }

    function renderFilterPopoverList(inputId, textId, listId, popoverId, optionsArr) {
      const inputEl = document.getElementById(inputId);
      const textEl = document.getElementById(textId);
      const listEl = document.getElementById(listId);
      if (!inputEl || !listEl) return;

      const currentVal = inputEl.value || 'all';
      const found = optionsArr.find(o => o.value === currentVal) || optionsArr[0];
      if (textEl && found) textEl.textContent = found.label;

      listEl.innerHTML = '';
      optionsArr.forEach(opt => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = opt.label;
        btn.className = opt.value === currentVal
          ? 'w-full text-left btn-primary px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer'
          : 'w-full text-left px-3.5 py-2 rounded-full themed-subtle hover:opacity-80 text-xs font-medium transition cursor-pointer';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          inputEl.value = opt.value;
          if (textEl) textEl.textContent = opt.label;
          document.getElementById(popoverId)?.classList.add('hidden');
          renderApp();
        });
        listEl.appendChild(btn);
      });
    }

    document.getElementById('cardInvoiceFilterBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      renderApp();
      const pop = document.getElementById('cardInvoiceFilterPopover');
      const wasHidden = pop ? pop.classList.contains('hidden') : true;
      closeAllFilterPickers('cardInvoiceFilterPopover');
      if (pop) {
        if (wasHidden) pop.classList.remove('hidden');
        else pop.classList.add('hidden');
      }
    });
    document.getElementById('closeCardInvoicePopBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('cardInvoiceFilterPopover')?.classList.add('hidden');
    });
    document.getElementById('cardInvoiceFilterPopover')?.addEventListener('click', (e) => e.stopPropagation());

    document.getElementById('filterPaymentBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      renderFilterPopoverList('filterPayment', 'filterPaymentText', 'filterPaymentOptionsList', 'filterPaymentPopover', STATEMENT_PAYMENT_OPTS);
      const pop = document.getElementById('filterPaymentPopover');
      const wasHidden = pop ? pop.classList.contains('hidden') : true;
      closeAllFilterPickers('filterPaymentPopover');
      if (pop) {
        if (wasHidden) pop.classList.remove('hidden');
        else pop.classList.add('hidden');
      }
    });
    document.getElementById('closeFilterPaymentPopBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('filterPaymentPopover')?.classList.add('hidden');
    });
    document.getElementById('filterPaymentPopover')?.addEventListener('click', (e) => e.stopPropagation());

    document.getElementById('filterRecurrenceBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      renderFilterPopoverList('filterRecurrence', 'filterRecurrenceText', 'filterRecurrenceOptionsList', 'filterRecurrencePopover', STATEMENT_RECURRENCE_OPTS);
      const pop = document.getElementById('filterRecurrencePopover');
      const wasHidden = pop ? pop.classList.contains('hidden') : true;
      closeAllFilterPickers('filterRecurrencePopover');
      if (pop) {
        if (wasHidden) pop.classList.remove('hidden');
        else pop.classList.add('hidden');
      }
    });
    document.getElementById('closeFilterRecurrencePopBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('filterRecurrencePopover')?.classList.add('hidden');
    });
    document.getElementById('filterRecurrencePopover')?.addEventListener('click', (e) => e.stopPropagation());

    document.getElementById('filterTypeBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      renderFilterPopoverList('filterType', 'filterTypeText', 'filterTypeOptionsList', 'filterTypePopover', STATEMENT_TYPE_OPTS);
      const pop = document.getElementById('filterTypePopover');
      const wasHidden = pop ? pop.classList.contains('hidden') : true;
      closeAllFilterPickers('filterTypePopover');
      if (pop) {
        if (wasHidden) pop.classList.remove('hidden');
        else pop.classList.add('hidden');
      }
    });
    document.getElementById('closeFilterTypePopBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('filterTypePopover')?.classList.add('hidden');
    });
    document.getElementById('filterTypePopover')?.addEventListener('click', (e) => e.stopPropagation());

    renderFilterPopoverList('filterPayment', 'filterPaymentText', 'filterPaymentOptionsList', 'filterPaymentPopover', STATEMENT_PAYMENT_OPTS);
    renderFilterPopoverList('filterRecurrence', 'filterRecurrenceText', 'filterRecurrenceOptionsList', 'filterRecurrencePopover', STATEMENT_RECURRENCE_OPTS);
    renderFilterPopoverList('filterType', 'filterTypeText', 'filterTypeOptionsList', 'filterTypePopover', STATEMENT_TYPE_OPTS);

    const searchStatementInput = document.getElementById('searchStatementDesc');
    const clearStatementSearchBtn = document.getElementById('clearStatementSearchBtn');
    if (searchStatementInput) {
      searchStatementInput.addEventListener('input', renderApp);
    }
    if (clearStatementSearchBtn) {
      clearStatementSearchBtn.addEventListener('click', () => {
        if (searchStatementInput) {
          searchStatementInput.value = '';
          searchStatementInput.focus();
        }
        renderApp();
      });
    }

    const menuBtn = document.getElementById('menuBtn');
    const menuDropdown = document.getElementById('menuDropdown');
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      menuDropdown.classList.toggle('hidden');
      themeDropdown.classList.add('hidden');
      document.getElementById('monthPopover').classList.add('hidden');
    });
    document.addEventListener('click', () => {
      menuDropdown.classList.add('hidden');
      themeDropdown.classList.add('hidden');
      document.getElementById('monthPopover').classList.add('hidden');
      closeAllModalPickers();
      closeAllFilterPickers();
    });


    // ==================== CARROSSEL DE CARTÕES (SETAS LATERAIS) ====================
    document.getElementById('cardsPrevBtn').addEventListener('click', () => {
      const track = document.getElementById('creditCardsTrack');
      const step = track.clientWidth * 0.85 || 300;
      track.scrollBy({ left: -step, behavior: 'smooth' });
    });

    document.getElementById('cardsNextBtn').addEventListener('click', () => {
      const track = document.getElementById('creditCardsTrack');
      const step = track.clientWidth * 0.85 || 300;
      track.scrollBy({ left: step, behavior: 'smooth' });
    });


    // ==================== IMPORTAR E EXPORTAR PLANILHA (.CSV / GOOGLE SHEETS) ====================
    function parseCsvAmount(rawStr) {
      if (!rawStr) return NaN;
      let cleaned = String(rawStr).replace(/R\$/gi, '').replace(/\s+/g, '').trim();
      if (cleaned.includes(',') && cleaned.includes('.')) {
        cleaned = cleaned.replace(/\./g, '').replace(',', '.');
      } else if (cleaned.includes(',')) {
        cleaned = cleaned.replace(',', '.');
      }
      return parseFloat(cleaned);
    }

    function parseCsvDateToISO(rawDate) {
      if (!rawDate) return '';
      const s = String(rawDate).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      const brMatch = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (brMatch) {
        const d = brMatch[1].padStart(2, '0');
        const m = brMatch[2].padStart(2, '0');
        const y = brMatch[3];
        return `${y}-${m}-${d}`;
      }
      return '';
    }

    function splitCsvRow(line, delimiter) {
      const cells = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === delimiter && !inQuotes) {
          cells.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
      cells.push(current.trim());
      return cells;
    }

    document.getElementById('importCsvBtn').addEventListener('click', () => {
      menuDropdown.classList.add('hidden');
      const input = document.getElementById('csvFileInput');
      input.value = '';
      input.click();
    });

    function detectMonthColumnsMap(rowsCols) {
      const monthNames = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
      for (let r = 0; r < rowsCols.length; r++) {
        const map = {};
        let foundCount = 0;
        rowsCols[r].forEach((cell, cIdx) => {
          const norm = String(cell || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
          const mIdx = monthNames.indexOf(norm);
          if (mIdx !== -1 && !(mIdx in map)) {
            map[mIdx] = cIdx;
            foundCount++;
          }
        });
        if (foundCount >= 3) {
          return { headerRowIndex: r, monthColMap: map };
        }
      }
      return null;
    }

    function ensureCategoryInState(type, catName) {
      const cleanCat = (catName || '').trim() || 'Outros';
      const list = type === 'income' ? categoriesState.income : categoriesState.expense;
      const match = list.find(c => c.toLowerCase() === cleanCat.toLowerCase());
      if (match) return match;
      list.push(cleanCat);
      return cleanCat;
    }

    function ensureCardInState(cardName) {
      const cleanName = (cardName || '').trim();
      if (!cleanName) return null;
      let found = creditCards.find(c => c.name.toLowerCase() === cleanName.toLowerCase());
      if (!found) {
        found = { id: 'card-' + Date.now() + '-' + Math.floor(Math.random() * 10000), name: cleanName, bestDay: 3, dueDay: 10, limit: 0, icon: '' };
        creditCards.push(found);
      }
      return found;
    }

    function importGridSpreadsheetCSV(rowsCols, gridInfo) {
      const { headerRowIndex, monthColMap } = gridInfo;
      const yearMatch = rowsCols.flat().join(' ').match(/\b(20\d{2})\b/);
      const year = yearMatch ? yearMatch[1] : new Date().getFullYear();

      let currentSectionType = 'expense';
      let currentCardName = '';
      let imported = 0;

      for (let r = headerRowIndex + 1; r < rowsCols.length; r++) {
        const row = rowsCols[r];
        const nonEmpty = row.map(c => (c || '').trim()).filter(Boolean);
        if (nonEmpty.length === 0) continue;

        const joinedUpper = nonEmpty.join(' ').toUpperCase();
        if (joinedUpper.startsWith('TOTAL') || joinedUpper.includes('TOTAL:')) continue;

        if (joinedUpper.includes('RECEITA FIXA') || joinedUpper.includes('RECEITAS')) {
          currentSectionType = 'income';
          currentCardName = '';
          continue;
        }
        if (joinedUpper.includes('DESPESAS FIXAS')) {
          currentSectionType = 'expense';
          currentCardName = '';
          continue;
        }
        if (joinedUpper.includes('PARCELAMENTO CART')) {
          currentSectionType = 'expense';
          continue;
        }

        // Linha de título de cartão (ex.: "Nubank" sozinho ou com espaços)
        const monthIndices = Object.keys(monthColMap).map(Number).sort((a, b) => a - b);
        const hasAnyMonthVal = monthIndices.some(mIdx => !isNaN(parseCsvAmount(row[monthColMap[mIdx]])));

        if (!hasAnyMonthVal && nonEmpty.length === 1 && isNaN(parseCsvAmount(nonEmpty[0]))) {
          currentCardName = nonEmpty[0];
          currentSectionType = 'expense';
          continue;
        }

        const desc = (row[0] || '').trim();
        if (!desc || !hasAnyMonthVal) continue;

        const isFixedSection = currentSectionType === 'income' || joinedUpper.includes('FIXA');
        const type = currentSectionType;
        const category = ensureCategoryInState(type, desc);
        const cardObj = (type === 'expense' && currentCardName) ? ensureCardInState(currentCardName) : null;

        // Agrupa meses consecutivos com o mesmo valor para criar parcelas/recorrências de forma limpa
        const activeMonths = [];
        monthIndices.forEach(mIdx => {
          const val = parseCsvAmount(row[monthColMap[mIdx]]);
          if (!isNaN(val) && val > 0) {
            activeMonths.push({ mIdx, val });
          }
        });

        if (activeMonths.length === 0) continue;

        if (isFixedSection) {
          const first = activeMonths[0];
          const ym = `${year}-${String(first.mIdx + 1).padStart(2, '0')}`;
          transactions.push({
            id: 'tx-grid-' + Date.now() + '-' + r + '-' + first.mIdx,
            type,
            description: desc,
            amount: first.val,
            date: `${ym}-05`,
            category,
            payment: type === 'expense' ? (cardObj ? 'Cartão de Crédito' : 'Pix') : '',
            cardId: cardObj ? cardObj.id : '',
            installments: 1,
            isFixed: true
          });
          imported++;
        } else {
          // Agrupa blocos contínuos de parcelas
          let i = 0;
          while (i < activeMonths.length) {
            const startBlock = activeMonths[i];
            let endIdx = i;
            while (
              endIdx + 1 < activeMonths.length &&
              activeMonths[endIdx + 1].mIdx === activeMonths[endIdx].mIdx + 1 &&
              Math.abs(activeMonths[endIdx + 1].val - startBlock.val) < 0.02
            ) {
              endIdx++;
            }
            const count = endIdx - i + 1;
            const totalParcelado = Number((startBlock.val * count).toFixed(2));
            const ym = `${year}-${String(startBlock.mIdx + 1).padStart(2, '0')}`;
            const day = cardObj ? String(Math.max(1, Math.min(28, (parseInt(cardObj.bestDay, 10) || 3) - 1))).padStart(2, '0') : '05';

            transactions.push({
              id: 'tx-grid-' + Date.now() + '-' + r + '-' + i,
              type: 'expense',
              description: desc,
              amount: totalParcelado,
              date: `${ym}-${day}`,
              category,
              payment: cardObj ? 'Cartão de Crédito' : 'Cartão de Débito',
              cardId: cardObj ? cardObj.id : '',
              installments: count,
              isFixed: false
            });
            imported++;
            i = endIdx + 1;
          }
        }
      }

      return imported;
    }

    document.getElementById('csvFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = function (evt) {
        const rawText = String(evt.target.result || '');
        const lines = rawText.split(/\r?\n/).filter(l => l.trim().length > 0);
        if (lines.length < 2) {
          alert('O arquivo CSV está vazio ou não possui linhas de lançamentos.');
          return;
        }

        const sampleHeader = lines.slice(0, 8).join(' ');
        const delimiter = (sampleHeader.split(';').length > sampleHeader.split(',').length) ? ';' : ',';
        const rowsCols = lines.map(l => splitCsvRow(l.replace(/^\uFEFF/, ''), delimiter));

        // 1) Tenta reconhecer planilha no formato grade mensal (Janeiro..Dezembro)
        const gridInfo = detectMonthColumnsMap(rowsCols);
        if (gridInfo) {
          const importedGrid = importGridSpreadsheetCSV(rowsCols, gridInfo);
          if (importedGrid > 0) {
            saveCards();
            saveCategories();
            saveTransactions();
            renderApp();
            showSaveToast(`${importedGrid} lançamento(s) importado(s) da planilha mensal!`);
          } else {
            alert('A planilha mensal foi detectada, mas não havia valores preenchidos nos meses.');
          }
          return;
        }

        // 2) Caso contrário, lê planilha no formato de lista com colunas
        const headers = rowsCols[0].map(h =>
          h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        );

        const findCol = (terms) => headers.findIndex(h => terms.some(t => h.includes(t)));
        const idxDate = findCol(['data', 'date', 'dia']);
        const idxDesc = findCol(['descri', 'historico', 'item', 'nome', 'titulo']);
        const idxAmount = findCol(['valor', 'amount', 'preco', 'total']);
        const idxType = findCol(['tipo', 'type', 'natureza']);
        const idxCat = findCol(['categ']);
        const idxPay = findCol(['pagamento', 'meio', 'forma']);
        const idxCard = findCol(['cartao', 'conta', 'banco']);
        const idxInst = findCol(['parcela']);
        const idxFixed = findCol(['fixo', 'recorrente']);

        if (idxDesc === -1 || idxAmount === -1) {
          alert('Não foi possível identificar as colunas de "Descrição" e "Valor" (nem grade mensal de Janeiro a Dezembro) no CSV. Você pode baixar o modelo no menu para conferir.');
          return;
        }

        let imported = 0;
        const fallbackDate = new Date().toISOString().slice(0, 10);

        for (let i = 1; i < rowsCols.length; i++) {
          const cols = rowsCols[i];
          const description = (cols[idxDesc] || '').trim();
          const amount = parseCsvAmount(cols[idxAmount]);
          if (!description || isNaN(amount) || amount <= 0) continue;

          const date = (idxDate !== -1 ? parseCsvDateToISO(cols[idxDate]) : '') || fallbackDate;
          const rawType = idxType !== -1 ? (cols[idxType] || '').toLowerCase() : '';
          const type = (rawType.includes('receita') || rawType.includes('entrada') || rawType === 'income') ? 'income' : 'expense';

          const category = ensureCategoryInState(type, (idxCat !== -1 && cols[idxCat]) ? cols[idxCat].trim() : 'Outros');

          let payment = '';
          let cardId = '';
          let installments = 1;
          const rawFixed = idxFixed !== -1 ? (cols[idxFixed] || '').toLowerCase() : '';
          const isFixed = ['sim', 's', 'true', '1', 'fixo', 'mensal'].includes(rawFixed);

          if (type === 'expense') {
            const rawPay = idxPay !== -1 ? (cols[idxPay] || '').toLowerCase() : '';
            if (rawPay.includes('debito') || rawPay.includes('débito')) payment = 'Cartão de Débito';
            else if (rawPay.includes('pix')) payment = 'Pix';
            else if (rawPay.includes('dinheiro')) payment = 'Dinheiro';
            else payment = 'Cartão de Crédito';

            if (idxCard !== -1 && cols[idxCard]) {
              const matchedCard = ensureCardInState(cols[idxCard].trim());
              if (matchedCard) cardId = matchedCard.id;
            }

            if (payment === 'Cartão de Crédito' && !isFixed && idxInst !== -1 && cols[idxInst]) {
              const instMatch = String(cols[idxInst]).match(/(\d+)/);
              if (instMatch) {
                const instNum = parseInt(instMatch[1], 10);
                if (instNum >= 1 && instNum <= 24) installments = instNum;
              }
            }
          }

          transactions.push({
            id: 'tx-csv-' + Date.now() + '-' + i,
            type,
            description,
            amount,
            date,
            category,
            payment,
            cardId,
            installments,
            isFixed
          });
          imported++;
        }

        if (imported > 0) {
          saveCards();
          saveCategories();
          saveTransactions();
          renderApp();
          showSaveToast(`${imported} lançamento(s) importado(s) do CSV!`);
        } else {
          alert('Nenhum lançamento válido foi encontrado no CSV.');
        }
      };
      reader.readAsText(file, 'UTF-8');
    });

    document.getElementById('exportCsvBtn').addEventListener('click', () => {
      menuDropdown.classList.add('hidden');
      if (transactions.length === 0) {
        alert('Não há lançamentos para exportar em CSV.');
        return;
      }

      const headers = ['Data', 'Descrição', 'Tipo', 'Categoria', 'Forma de Pagamento', 'Cartão / Conta', 'Parcelas', 'Fixo', 'Valor (R$)'];
      const rows = transactions.map(tx => {
        const cardObj = creditCards.find(c => c.id === tx.cardId);
        const cardName = cardObj ? cardObj.name : '';
        const typeLabel = tx.type === 'income' ? 'Receita' : 'Despesa';
        const catValue = (tx.category && String(tx.category).trim()) ? String(tx.category).trim() : (tx.type === 'income' ? 'Outros' : 'Outros');
        const payLabel = tx.type === 'income'
          ? 'Receita (Entrada)'
          : ((tx.payment && String(tx.payment).trim()) ? String(tx.payment).trim() : 'Dinheiro');
        const fixedLabel = tx.isFixed ? 'Sim' : 'Não';
        const amountFormatted = Number(tx.amount).toFixed(2).replace('.', ',');

        return [
          formatDateBR(tx.date),
          tx.description || '',
          typeLabel,
          catValue,
          payLabel,
          cardName,
          tx.installments || 1,
          fixedLabel,
          amountFormatted
        ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';');
      });

      const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lancamentos-${getCurrentYYYYMM()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showSaveToast('Planilha CSV exportada!');
    });

    document.getElementById('downloadCsvTemplateBtn').addEventListener('click', () => {
      menuDropdown.classList.add('hidden');
      const headers = ['Data', 'Descrição', 'Tipo', 'Categoria', 'Forma de Pagamento', 'Cartão / Conta', 'Parcelas', 'Fixo', 'Valor (R$)'];
      const sampleRows = [
        ['05/12/2026', 'Salário', 'Receita', 'Salário', '', '', '1', 'Sim', '3500,00'],
        ['10/12/2026', 'Mensalidade Faculdade', 'Despesa', 'Faculdade', 'Pix', 'Nubank', '1', 'Sim', '689,90'],
        ['12/12/2026', 'Compra Online', 'Despesa', 'Compras online', 'Cartão de Crédito', 'Nubank', '3', 'Não', '360,00']
      ];
      const csvContent = '\uFEFF' + [headers.join(';'), ...sampleRows.map(r => r.map(v => `"${v}"`).join(';'))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'modelo-planilha-sheets.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showSaveToast('Modelo CSV baixado!');
    });

    // ==================== EXPORTAR E IMPORTAR BACKUP (.JSON) ====================
    function exportFullBackup() {
      const normalizedTx = transactions.map(tx => ({
        ...tx,
        category: (tx.category && String(tx.category).trim()) ? String(tx.category).trim() : 'Outros',
        payment: tx.type === 'income'
          ? ''
          : ((tx.payment && String(tx.payment).trim()) ? String(tx.payment).trim() : 'Dinheiro')
      }));

      const backupPayload = {
        app: 'ControleFinanceiro',
        version: 14,
        exportedAt: new Date().toISOString(),
        userName: userName || '',
        theme: localStorage.getItem(STORAGE_THEME_KEY) || 'pastel-mint',
        creditCards: creditCards,
        transactions: normalizedTx,
        paidInvoices: paidInvoices,
        categoriesState: {
          expense: Array.isArray(categoriesState?.expense) ? [...categoriesState.expense] : [...DEFAULT_CATEGORIES.expense],
          income: Array.isArray(categoriesState?.income) ? [...categoriesState.income] : [...DEFAULT_CATEGORIES.income]
        }
      };

      const jsonStr = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'backup-controle-financeiro-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showSaveToast('Backup exportado com sucesso!');
    }

    document.getElementById('exportBackupBtn').addEventListener('click', () => {
      menuDropdown.classList.add('hidden');
      exportFullBackup();
    });

    document.getElementById('importBackupBtn').addEventListener('click', () => {
      menuDropdown.classList.add('hidden');
      const input = document.getElementById('backupFileInput');
      input.value = '';
      input.click();
    });

    document.getElementById('backupFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = function (evt) {
        try {
          const data = JSON.parse(evt.target.result);
          if (!data || (!Array.isArray(data.transactions) && !Array.isArray(data.creditCards))) {
            alert('Arquivo de backup inválido. Selecione um arquivo .json exportado por este site.');
            return;
          }

          if (!confirm('Restaurar este backup? Os dados atuais serão substituídos pelos dados do arquivo.')) {
            return;
          }

          if (Array.isArray(data.creditCards)) creditCards = data.creditCards;
          if (Array.isArray(data.transactions)) transactions = data.transactions;
          if (data.paidInvoices && typeof data.paidInvoices === 'object') paidInvoices = data.paidInvoices;
          if (data.categoriesState && Array.isArray(data.categoriesState.expense) && Array.isArray(data.categoriesState.income)) {
            categoriesState = data.categoriesState;
          }
          if (typeof data.userName === 'string') {
            userName = data.userName;
            localStorage.setItem(STORAGE_NAME_KEY, userName);
            updateHeaderTitle();
          }

          saveCards();
          saveTransactions();
          savePaidInvoices();
          saveCategories();

          if (typeof data.theme === 'string') {
            applyTheme(data.theme);
          } else {
            renderApp();
          }

          showSaveToast('Backup restaurado com sucesso!');
        } catch (err) {
          alert('Não foi possível ler o arquivo de backup. Verifique se o arquivo .json não está corrompido.');
        }
      };
      reader.readAsText(file, 'UTF-8');
    });

    document.getElementById('saveNowBtn').addEventListener('click', saveEverythingWithFeedback);

    document.getElementById('resetDemoBtn').addEventListener('click', () => {
      if (confirm('Restaurar cartões, categorias e lançamentos de exemplo?')) {
        creditCards = getSeedCards();
        transactions = getSeedTransactions();
        paidInvoices = {};
        categoriesState = { expense: [...DEFAULT_CATEGORIES.expense], income: [...DEFAULT_CATEGORIES.income] };
        saveCards();
        saveTransactions();
        savePaidInvoices();
        saveCategories();
        setSelectedMonth(getCurrentYYYYMM(), true);
        showSaveToast('Dados de exemplo restaurados!');
      }
    });

    document.getElementById('clearAllBtn').addEventListener('click', () => {
      if (confirm('Apagar todos os lançamentos e cartões para começar do zero?')) {
        creditCards = [];
        transactions = [];
        paidInvoices = {};
        saveCards();
        saveTransactions();
        savePaidInvoices();
        renderApp();
        showSaveToast('Dados limpos!');
      }
    });

    window.addEventListener('resize', () => {
      renderApp();
    });


    // ==================== REORDENAR CATEGORIAS E CARTÕES (CLICAR E SEGURAR) ====================
    function moveArrayItem(arr, fromIdx, toIdx) {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= arr.length || toIdx >= arr.length) return false;
      const [moved] = arr.splice(fromIdx, 1);
      arr.splice(toIdx, 0, moved);
      return true;
    }

    function attachCategoryDragListeners() {
      document.querySelectorAll('.drag-handle-btn[data-drag-cat-type]').forEach(handle => {
        handle.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          const catType = handle.dataset.dragCatType;
          const fromIdx = parseInt(handle.dataset.dragCatIndex, 10);
          const listEl = catType === 'income'
            ? document.getElementById('incomeCategoryList')
            : document.getElementById('expenseCategoryList');
          if (!listEl) return;

          const items = [...listEl.querySelectorAll('li')];
          const sourceItem = items[fromIdx];
          if (sourceItem) sourceItem.classList.add('dragging-row');

          let hoverIdx = fromIdx;

          const onPointerMove = (moveEvt) => {
            const target = document.elementFromPoint(moveEvt.clientX, moveEvt.clientY);
            const targetLi = target ? target.closest('li') : null;
            items.forEach(el => el.classList.remove('drag-over-target'));

            if (targetLi && listEl.contains(targetLi)) {
              const idx = items.indexOf(targetLi);
              if (idx !== -1) {
                hoverIdx = idx;
                targetLi.classList.add('drag-over-target');
              }
            }
          };

          const onPointerUp = () => {
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerup', onPointerUp);
            items.forEach(el => {
              el.classList.remove('dragging-row');
              el.classList.remove('drag-over-target');
            });

            if (hoverIdx !== fromIdx) {
              const targetArr = catType === 'income' ? categoriesState.income : categoriesState.expense;
              if (moveArrayItem(targetArr, fromIdx, hoverIdx)) {
                saveCategories();
                renderCategoriesTab();
                showSaveToast('Posição da categoria atualizada!');
              }
            }
          };

          document.addEventListener('pointermove', onPointerMove);
          document.addEventListener('pointerup', onPointerUp);
        });
      });
    }

    function attachCardDragListeners() {
      document.querySelectorAll('.drag-handle-btn[data-drag-card-index]').forEach(handle => {
        handle.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          const fromIdx = parseInt(handle.dataset.dragCardIndex, 10);
          const trackEl = document.getElementById('creditCardsTrack');
          if (!trackEl) return;

          const slides = [...trackEl.querySelectorAll('.card-slide-item')];
          const sourceSlide = slides[fromIdx];
          if (sourceSlide) sourceSlide.classList.add('dragging-row');

          let hoverIdx = fromIdx;

          const onPointerMove = (moveEvt) => {
            const target = document.elementFromPoint(moveEvt.clientX, moveEvt.clientY);
            const targetSlide = target ? target.closest('.card-slide-item') : null;
            slides.forEach(el => el.classList.remove('drag-over-target'));

            if (targetSlide && trackEl.contains(targetSlide)) {
              const idx = slides.indexOf(targetSlide);
              if (idx !== -1) {
                hoverIdx = idx;
                targetSlide.classList.add('drag-over-target');
              }
            }
          };

          const onPointerUp = () => {
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerup', onPointerUp);
            slides.forEach(el => {
              el.classList.remove('dragging-row');
              el.classList.remove('drag-over-target');
            });

            if (hoverIdx !== fromIdx && moveArrayItem(creditCards, fromIdx, hoverIdx)) {
              saveCards();
              renderApp();
              showSaveToast('Posição do cartão atualizada!');
            }
          };

          document.addEventListener('pointermove', onPointerMove);
          document.addEventListener('pointerup', onPointerUp);
        });
      });
    }

    // ==================== INICIALIZAÇÃO ====================
    const savedTheme = localStorage.getItem(STORAGE_THEME_KEY) || 'pastel-mint';
    userName = localStorage.getItem(STORAGE_NAME_KEY) || '';

    loadAllData();
    updateHeaderTitle();
    setSelectedMonth(getCurrentYYYYMM(), false);
    applyTheme(savedTheme);
    renderApp();

    if (!userName) {
      openUserNameModal(false);
    }

    // ==================== SINCRONIZAÇÃO AUTOMÁTICA EM NUVEM ====================
    const STORAGE_SYNC_CFG_KEY = 'financas_pessoais_sync_cfg_v15';
    let cloudSyncConfig = {
      enabled: true,
      spaceKey: '',
      projectUrl: '',
      apiKey: '',
      lastUpdatedAt: ''
    };
    let isApplyingRemoteState = false;
    let pushDebounceTimer = null;

    function loadCloudSyncConfig() {
      try {
        const raw = localStorage.getItem(STORAGE_SYNC_CFG_KEY);
        if (raw) {
          cloudSyncConfig = { ...cloudSyncConfig, ...JSON.parse(raw) };
        }
      } catch (e) {}
    }

    function saveCloudSyncConfig() {
      localStorage.setItem(STORAGE_SYNC_CFG_KEY, JSON.stringify(cloudSyncConfig));
    }

    function isCloudSyncReady() {
      return Boolean(cloudSyncConfig.enabled && cloudSyncConfig.spaceKey && cloudSyncConfig.projectUrl);
    }

    function updateCloudSyncBarUI(customText = null, state = null) {
      const dot = document.getElementById('cloudSyncDot');
      const textEl = document.getElementById('cloudSyncStatusText');
      if (!dot || !textEl) return;

      if (!cloudSyncConfig.spaceKey || !cloudSyncConfig.projectUrl) {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0';
        textEl.textContent = customText || 'Sync Automática: configure seu espaço na nuvem para sincronizar sem backup manual';
        return;
      }

      if (!cloudSyncConfig.enabled) {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0';
        textEl.textContent = customText || `Sync Automática pausada (${cloudSyncConfig.spaceKey})`;
        return;
      }

      if (state === 'syncing') {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse shrink-0';
        textEl.textContent = customText || `Sincronizando espaço "${cloudSyncConfig.spaceKey}"...`;
      } else if (state === 'error') {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0';
        textEl.textContent = customText || 'Erro na sincronização automática — verifique URL/chave';
      } else {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0';
        const timeLabel = cloudSyncConfig.lastUpdatedAt
          ? ` às ${new Date(cloudSyncConfig.lastUpdatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
          : '';
        textEl.textContent = customText || `Sync Automática ativa (${cloudSyncConfig.spaceKey})${timeLabel}`;
      }
    }

    function buildFullSnapshotPayload() {
      return {
        app: 'ControleFinanceiro',
        version: 15,
        updatedAt: new Date().toISOString(),
        userName: userName || '',
        theme: localStorage.getItem(STORAGE_THEME_KEY) || 'pastel-mint',
        creditCards: creditCards,
        transactions: transactions,
        paidInvoices: paidInvoices,
        categoriesState: categoriesState
      };
    }

    function applyRemoteSnapshotPayload(remoteData) {
      if (!remoteData || typeof remoteData !== 'object') return false;
      isApplyingRemoteState = true;
      try {
        if (Array.isArray(remoteData.creditCards)) {
          creditCards = remoteData.creditCards;
          saveCards();
        }
        if (Array.isArray(remoteData.transactions)) {
          transactions = remoteData.transactions;
          saveTransactions();
        }
        if (remoteData.paidInvoices && typeof remoteData.paidInvoices === 'object') {
          paidInvoices = remoteData.paidInvoices;
          savePaidInvoices();
        }
        if (remoteData.categoriesState && Array.isArray(remoteData.categoriesState.expense) && Array.isArray(remoteData.categoriesState.income)) {
          categoriesState = remoteData.categoriesState;
          saveCategories();
        }
        if (typeof remoteData.userName === 'string') {
          userName = remoteData.userName;
          localStorage.setItem(STORAGE_NAME_KEY, userName);
          updateHeaderTitle();
        }
        if (typeof remoteData.theme === 'string') {
          const html = document.documentElement;
          html.setAttribute('data-theme', remoteData.theme);
          if (DARK_THEMES.has(remoteData.theme)) html.classList.add('dark');
          else html.classList.remove('dark');
          localStorage.setItem(STORAGE_THEME_KEY, remoteData.theme);
          document.querySelectorAll('.theme-opt').forEach(btn => {
            if (btn.dataset.setTheme === remoteData.theme) {
              btn.classList.add('ring-2', 'font-bold');
              btn.style.borderColor = 'var(--primary)';
            } else {
              btn.classList.remove('ring-2', 'font-bold');
              btn.style.borderColor = 'var(--border-soft)';
            }
          });
        }
        renderApp();
        return true;
      } finally {
        isApplyingRemoteState = false;
      }
    }

    async function pushSnapshotToCloud(showFeedback = false) {
      if (!isCloudSyncReady() || isApplyingRemoteState) return;
      const baseUrl = cloudSyncConfig.projectUrl.replace(/\/+$/, '');
      const spaceKey = encodeURIComponent(cloudSyncConfig.spaceKey.trim());
      const payload = buildFullSnapshotPayload();

      updateCloudSyncBarUI(null, 'syncing');

      try {
        if (baseUrl.includes('firebaseio.com')) {
          const res = await fetch(`${baseUrl}/finance_spaces/${spaceKey}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!res.ok) throw new Error('Firebase HTTP ' + res.status);
        } else if (baseUrl.includes('supabase.co') && cloudSyncConfig.apiKey) {
          const endpoint = `${baseUrl}/rest/v1/finance_sync_spaces?on_conflict=space_key`;
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': cloudSyncConfig.apiKey.trim(),
              'Authorization': `Bearer ${cloudSyncConfig.apiKey.trim()}`,
              'Prefer': 'resolution=merge-duplicates,return=minimal'
            },
            body: JSON.stringify([{
              space_key: cloudSyncConfig.spaceKey.trim(),
              payload: payload,
              updated_at: payload.updatedAt
            }])
          });
          if (!res.ok) throw new Error('Supabase HTTP ' + res.status);
        } else {
          updateCloudSyncBarUI('Configure uma URL do Firebase ou Supabase para salvar automático', 'error');
          return;
        }

        cloudSyncConfig.lastUpdatedAt = payload.updatedAt;
        saveCloudSyncConfig();
        updateCloudSyncBarUI(null, 'ok');
        if (showFeedback) showSaveToast('Sincronizado automaticamente na nuvem!');
      } catch (err) {
        updateCloudSyncBarUI(null, 'error');
        if (showFeedback) alert('Não foi possível sincronizar agora. Verifique a URL, a chave e a conexão.');
      }
    }

    async function pullSnapshotFromCloud(showFeedback = false) {
      if (!isCloudSyncReady()) return;
      const baseUrl = cloudSyncConfig.projectUrl.replace(/\/+$/, '');
      const spaceKey = encodeURIComponent(cloudSyncConfig.spaceKey.trim());

      updateCloudSyncBarUI(null, 'syncing');

      try {
        let remotePayload = null;

        if (baseUrl.includes('firebaseio.com')) {
          const res = await fetch(`${baseUrl}/finance_spaces/${spaceKey}.json`);
          if (!res.ok) throw new Error('Firebase HTTP ' + res.status);
          remotePayload = await res.json();
        } else if (baseUrl.includes('supabase.co') && cloudSyncConfig.apiKey) {
          const endpoint = `${baseUrl}/rest/v1/finance_sync_spaces?space_key=eq.${spaceKey}&select=payload,updated_at`;
          const res = await fetch(endpoint, {
            headers: {
              'apikey': cloudSyncConfig.apiKey.trim(),
              'Authorization': `Bearer ${cloudSyncConfig.apiKey.trim()}`
            }
          });
          if (!res.ok) throw new Error('Supabase HTTP ' + res.status);
          const rows = await res.json();
          if (Array.isArray(rows) && rows.length > 0) {
            remotePayload = rows[0].payload;
          }
        } else {
          updateCloudSyncBarUI('Configure uma URL do Firebase ou Supabase para sincronizar', 'error');
          return;
        }

        if (remotePayload && remotePayload.updatedAt) {
          const localTime = cloudSyncConfig.lastUpdatedAt ? Date.parse(cloudSyncConfig.lastUpdatedAt) : 0;
          const remoteTime = Date.parse(remotePayload.updatedAt) || 0;

          if (remoteTime > localTime || showFeedback) {
            applyRemoteSnapshotPayload(remotePayload);
            cloudSyncConfig.lastUpdatedAt = remotePayload.updatedAt;
            saveCloudSyncConfig();
            updateCloudSyncBarUI(null, 'ok');
            if (showFeedback) showSaveToast('Dados atualizados da nuvem!');
            return;
          }
        }

        updateCloudSyncBarUI(null, 'ok');
        if (showFeedback) showSaveToast('Seus dados já estão sincronizados!');
      } catch (err) {
        updateCloudSyncBarUI(null, 'error');
        if (showFeedback) alert('Não foi possível buscar os dados da nuvem agora.');
      }
    }

    function scheduleAutoCloudPush() {
      if (!isCloudSyncReady() || isApplyingRemoteState) return;
      clearTimeout(pushDebounceTimer);
      pushDebounceTimer = setTimeout(() => {
        pushSnapshotToCloud(false);
      }, 600);
    }

    // Gancho automático sempre que salvar localmente
    const _origSaveCards = saveCards;
    saveCards = function () {
      _origSaveCards();
      scheduleAutoCloudPush();
    };

    const _origSaveTransactions = saveTransactions;
    saveTransactions = function () {
      _origSaveTransactions();
      scheduleAutoCloudPush();
    };

    const _origSavePaidInvoices = savePaidInvoices;
    savePaidInvoices = function () {
      _origSavePaidInvoices();
      scheduleAutoCloudPush();
    };

    const _origSaveCategories = saveCategories;
    saveCategories = function () {
      _origSaveCategories();
      scheduleAutoCloudPush();
    };

    // Controles do Modal de Sincronização Automática
    const cloudSyncModal = document.getElementById('cloudSyncModal');
    function openCloudSyncModal() {
      document.getElementById('syncSpaceKey').value = cloudSyncConfig.spaceKey || '';
      document.getElementById('syncProjectUrl').value = cloudSyncConfig.projectUrl || '';
      document.getElementById('syncApiKey').value = cloudSyncConfig.apiKey || '';
      document.getElementById('syncAutoEnabled').checked = Boolean(cloudSyncConfig.enabled);
      cloudSyncModal.classList.remove('hidden');
    }

    function closeCloudSyncModal() {
      cloudSyncModal.classList.add('hidden');
    }

    document.getElementById('cloudSyncConfigBtn').addEventListener('click', openCloudSyncModal);
    document.getElementById('closeCloudSyncModalBtn').addEventListener('click', closeCloudSyncModal);
    document.getElementById('cancelCloudSyncModalBtn').addEventListener('click', closeCloudSyncModal);
    cloudSyncModal.addEventListener('click', (e) => { if (e.target === cloudSyncModal) closeCloudSyncModal(); });

    document.getElementById('cloudSyncNowBtn').addEventListener('click', async () => {
      if (!isCloudSyncReady()) {
        openCloudSyncModal();
        return;
      }
      await pullSnapshotFromCloud(false);
      await pushSnapshotToCloud(true);
    });

    document.getElementById('syncPullNowModalBtn').addEventListener('click', async () => {
      cloudSyncConfig.spaceKey = document.getElementById('syncSpaceKey').value.trim();
      cloudSyncConfig.projectUrl = document.getElementById('syncProjectUrl').value.trim();
      cloudSyncConfig.apiKey = document.getElementById('syncApiKey').value.trim();
      cloudSyncConfig.enabled = document.getElementById('syncAutoEnabled').checked;
      saveCloudSyncConfig();
      await pullSnapshotFromCloud(true);
    });

    document.getElementById('cloudSyncForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      cloudSyncConfig.spaceKey = document.getElementById('syncSpaceKey').value.trim();
      cloudSyncConfig.projectUrl = document.getElementById('syncProjectUrl').value.trim();
      cloudSyncConfig.apiKey = document.getElementById('syncApiKey').value.trim();
      cloudSyncConfig.enabled = document.getElementById('syncAutoEnabled').checked;
      saveCloudSyncConfig();
      updateCloudSyncBarUI();
      closeCloudSyncModal();

      if (isCloudSyncReady()) {
        await pullSnapshotFromCloud(false);
        await pushSnapshotToCloud(true);
      }
    });

    // Sincronização automática ao abrir a página ou voltar para a aba/celular
    loadCloudSyncConfig();
    updateCloudSyncBarUI();
    if (isCloudSyncReady()) {
      pullSnapshotFromCloud(false);
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && isCloudSyncReady()) {
        pullSnapshotFromCloud(false);
      }
    });