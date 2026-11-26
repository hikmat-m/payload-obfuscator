/**
 * Payload Obfuscator - Frontend controller
 */
(function () {
    'use strict';

    function initTheme() {
        const html = document.documentElement;
        const toggle = document.getElementById('themeToggle');
        const icon = document.getElementById('themeIcon');
        const saved = localStorage.getItem('theme') || 'auto';
        html.setAttribute('data-theme', saved);
        updateIcon(saved);

        if (toggle) {
            toggle.addEventListener('click', () => {
                const current = html.getAttribute('data-theme');
                const next = current === 'light' ? 'dark' : current === 'dark' ? 'auto' : 'light';
                html.setAttribute('data-theme', next);
                localStorage.setItem('theme', next);
                updateIcon(next);
            });
        }
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
                e.preventDefault();
                toggle && toggle.click();
            }
        });
        function updateIcon(theme) {
            if (!icon) return;
            icon.className = theme === 'dark' ? 'bi bi-sun'
                : theme === 'light' ? 'bi bi-moon-stars' : 'bi bi-circle-half';
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        initTheme();

        const state = {
            selected: new Set(),
            techniques: {},
            results: [],
            lastBaseCommand: '',
            quickPayloads: [
                { name: 'Basic Cat', cmd: 'cat /etc/passwd' },
                { name: 'List Root', cmd: 'ls -la /' },
                { name: 'Current User', cmd: 'whoami' },
                { name: 'User ID', cmd: 'id' },
                { name: 'Network Info', cmd: 'ifconfig' },
                { name: 'Process List', cmd: 'ps aux' },
                { name: 'Cron Jobs', cmd: 'cat /etc/crontab' },
                { name: 'Sudo Version', cmd: 'sudo -V' },
                { name: 'Kernel Version', cmd: 'uname -a' },
                { name: 'Shell History', cmd: 'history' },
                { name: 'Env Variables', cmd: 'env' },
                { name: 'Open Ports', cmd: 'netstat -tulpn' }
            ]
        };

        const el = {
            search: document.getElementById('searchInput'),
            clearSearch: document.getElementById('clearSearchBtn'),
            platform: document.getElementById('platformFilter'),
            difficulty: document.getElementById('difficultyFilter'),
            visibleCount: document.getElementById('visibleCount'),
            items: Array.from(document.querySelectorAll('.technique-item')),
            checkboxes: Array.from(document.querySelectorAll('.technique-checkbox')),
            groups: Array.from(document.querySelectorAll('.category-group')),
            selectAll: document.getElementById('selectAllBtn'),
            clearAll: document.getElementById('clearAllBtn'),
            generate: document.getElementById('generateBtn'),
            form: document.getElementById('obfuscationForm'),
            submit: document.getElementById('submitBtn'),
            baseCommand: document.getElementById('baseCommand'),
            chain: document.getElementById('chainMode'),
            hiddenInput: document.getElementById('selectedTechniquesInput'),
            selectedCount: document.getElementById('selectedCount'),
            quick: document.getElementById('quickPayloads'),
            resultsCard: document.getElementById('resultsCard'),
            resultsBody: document.getElementById('resultsBody'),
            resultCount: document.getElementById('resultCount'),
            staleBadge: document.getElementById('staleBadge'),
            resultSearch: document.getElementById('resultSearch'),
            resultsEmpty: document.getElementById('resultsEmpty'),
            finalBox: document.getElementById('finalPayloadBox'),
            finalPayload: document.getElementById('finalPayload'),
            copyAll: document.getElementById('copyAllBtn'),
            copyFinal: document.getElementById('copyFinalBtn'),
            modal: document.getElementById('techniqueModal'),
            modalTitle: document.getElementById('modalTitle'),
            modalBody: document.getElementById('modalBody'),
            modalSelect: document.getElementById('modalSelectBtn')
        };

        let modalTechId = null;
        const modal = el.modal ? new bootstrap.Modal(el.modal) : null;

        init();

        function init() {
            loadTechniques();
            bindEvents();
            renderQuickPayloads();
            applyFilters();
            updateSelectedCount();
        }

        function loadTechniques() {
            el.items.forEach(item => {
                const id = item.dataset.techId;
                state.techniques[id] = {
                    id: id,
                    name: item.dataset.name || id,
                    category: item.dataset.category || '',
                    difficulty: item.dataset.difficulty || 'easy',
                    platforms: (item.dataset.platform || '').split(',').filter(Boolean),
                    tags: (item.dataset.tags || '').split(',').filter(Boolean),
                    description: item.querySelector('.technique-desc')?.textContent.trim() || '',
                    example: item.querySelector('.technique-example')?.textContent.trim() || '',
                    element: item,
                    checkbox: item.querySelector('.technique-checkbox')
                };
            });
            document.querySelectorAll('.technique-count').forEach(badge => {
                const cat = badge.dataset.category;
                badge.textContent = document.querySelectorAll(`#techniques-${cat} .technique-item`).length;
            });
        }

        function bindEvents() {
            el.items.forEach(item => {
                const checkbox = item.querySelector('.technique-checkbox');
                if (checkbox) checkbox.addEventListener('change', () => toggleTechnique(checkbox.value, checkbox.checked));
                item.addEventListener('click', (e) => {
                    if (e.target.closest('.detail-btn') || e.target.type === 'checkbox') return;
                    checkbox.checked = !checkbox.checked;
                    toggleTechnique(checkbox.value, checkbox.checked);
                });
                item.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        checkbox.checked = !checkbox.checked;
                        toggleTechnique(checkbox.value, checkbox.checked);
                    }
                });
            });

            document.querySelectorAll('.detail-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    openDetail(btn.dataset.techId);
                });
            });

            document.querySelectorAll('.select-category-btn').forEach(btn => {
                btn.addEventListener('click', () => selectCategory(btn.dataset.category));
            });

            if (el.search) el.search.addEventListener('input', applyFilters);
            if (el.platform) el.platform.addEventListener('change', applyFilters);
            if (el.difficulty) el.difficulty.addEventListener('change', applyFilters);
            if (el.clearSearch) el.clearSearch.addEventListener('click', () => {
                el.search.value = '';
                el.platform.value = '';
                el.difficulty.value = '';
                applyFilters();
                el.search.focus();
            });

            if (el.selectAll) el.selectAll.addEventListener('click', () => selectAllTechniques(true));
            if (el.clearAll) el.clearAll.addEventListener('click', () => selectAllTechniques(false));
            if (el.chain) {
                el.chain.addEventListener('change', () => { updateCopyLabel(); markStale(); });
                updateCopyLabel();
            }
            if (el.baseCommand) el.baseCommand.addEventListener('input', markStale);
            if (el.generate) el.generate.addEventListener('click', () => el.form && el.form.requestSubmit());
            if (el.form) el.form.addEventListener('submit', handleSubmit);
            if (el.copyAll) el.copyAll.addEventListener('click', copyAllResults);
            if (el.copyFinal) el.copyFinal.addEventListener('click', () => {
                if (el.finalPayload) copyText(el.finalPayload.textContent);
            });
            if (el.resultSearch) el.resultSearch.addEventListener('input', filterResults);

            document.querySelectorAll('[data-export]').forEach(btn => {
                btn.addEventListener('click', () => exportResults(btn.dataset.export));
            });

            if (el.modalSelect) el.modalSelect.addEventListener('click', () => {
                if (!modalTechId) return;
                toggleTechnique(modalTechId, true);
                modal.hide();
            });

            document.addEventListener('keydown', handleShortcuts);
        }

        function handleShortcuts(e) {
            if (e.ctrlKey && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                el.search && el.search.focus();
            } else if (e.ctrlKey && e.key === 'Enter') {
                e.preventDefault();
                el.form && el.form.requestSubmit();
            }
        }

        function applyFilters() {
            const query = (el.search ? el.search.value : '').trim().toLowerCase();
            const platform = el.platform ? el.platform.value : '';
            const difficulty = el.difficulty ? el.difficulty.value : '';
            let visible = 0;

            Object.values(state.techniques).forEach(tech => {
                const haystack = `${tech.name} ${tech.description} ${tech.example} ${tech.tags.join(' ')}`.toLowerCase();
                const matches = (!query || haystack.includes(query))
                    && (!platform || tech.platforms.includes(platform))
                    && (!difficulty || tech.difficulty === difficulty);
                tech.element.classList.toggle('d-none', !matches);
                if (matches) visible++;
            });

            el.groups.forEach(group => {
                const any = group.querySelectorAll('.technique-item:not(.d-none)').length > 0;
                group.classList.toggle('d-none', !any);
                const none = group.querySelector('.no-results');
                if (none) none.classList.toggle('d-none', any);
            });
            if (el.visibleCount) el.visibleCount.textContent = visible;
        }

        function toggleTechnique(id, checked) {
            const tech = state.techniques[id];
            if (!tech) return;
            if (checked) {
                state.selected.add(id);
                tech.element.classList.add('selected');
            } else {
                state.selected.delete(id);
                tech.element.classList.remove('selected');
            }
            if (tech.checkbox) tech.checkbox.checked = checked;
            tech.element.setAttribute('aria-pressed', checked ? 'true' : 'false');
            updateSelectedCount();
            updateHiddenInput();
            markStale();
        }

        function selectCategory(categoryId) {
            let count = 0;
            state.techniques && Object.values(state.techniques).forEach(tech => {
                if (tech.category === categoryId) {
                    if (!state.selected.has(tech.id)) count++;
                    toggleTechnique(tech.id, true);
                }
            });
            toast(count ? `Selected ${count} technique(s)` : 'Nothing new to select', 'info');
        }

        function selectAllTechniques(checked) {
            Object.values(state.techniques).forEach(tech => {
                if (checked !== state.selected.has(tech.id)) toggleTechnique(tech.id, checked);
            });
            toast(checked ? 'All techniques selected' : 'All techniques cleared', checked ? 'success' : 'info');
        }

        function markStale() {
            if (!el.resultsCard || el.resultsCard.style.display === 'none') return;
            if (el.staleBadge) el.staleBadge.classList.remove('d-none');
            el.resultsCard.classList.add('results-stale');
        }

        function clearStale() {
            if (el.staleBadge) el.staleBadge.classList.add('d-none');
            if (el.resultsCard) el.resultsCard.classList.remove('results-stale');
        }

        function updateCopyLabel() {
            if (!el.copyAll) return;
            const chained = !!(el.chain && el.chain.checked);
            el.copyAll.innerHTML = chained
                ? '<i class="bi bi-clipboard-check"></i> Copy Final Payload'
                : '<i class="bi bi-clipboard"></i> Copy All';
            el.copyAll.title = chained
                ? 'Copy only the final chained payload'
                : 'Copy every generated payload';
        }

        function updateSelectedCount() {
            if (el.selectedCount) el.selectedCount.textContent = state.selected.size;
            updateHiddenInput();
        }

        function updateHiddenInput() {
            if (el.hiddenInput) el.hiddenInput.value = JSON.stringify(Array.from(state.selected));
        }

        function openDetail(id) {
            const tech = state.techniques[id];
            if (!tech) return;
            modalTechId = id;
            if (el.modalTitle) el.modalTitle.textContent = tech.name;
            if (el.modalBody) {
                el.modalBody.innerHTML = `
                    <p class="mb-2">${escapeHtml(tech.description)}</p>
                    <div class="mb-2">
                        <span class="badge difficulty-badge difficulty-${escapeHtml(tech.difficulty)}">${escapeHtml(tech.difficulty)}</span>
                        ${tech.platforms.map(p => `<span class="badge platform-badge">${escapeHtml(p)}</span>`).join('')}
                        ${tech.tags.map(t => `<span class="badge tag-badge">#${escapeHtml(t)}</span>`).join('')}
                    </div>
                    <p class="small text-muted mb-1">Reference example</p>
                    <code>${escapeHtml(tech.example)}</code>`;
            }
            if (modal) modal.show();
        }

        function renderQuickPayloads() {
            if (!el.quick) return;
            el.quick.innerHTML = state.quickPayloads.map((p, i) => `
                <div class="col-12 col-sm-6 col-md-4 col-lg-3">
                    <div class="quick-payload-card" data-index="${i}" title="Load this command">
                        <div class="payload-name">${escapeHtml(p.name)}</div>
                        <div class="payload-command">${escapeHtml(p.cmd)}</div>
                    </div>
                </div>`).join('');
            el.quick.querySelectorAll('.quick-payload-card').forEach(card => {
                card.addEventListener('click', () => {
                    const payload = state.quickPayloads[parseInt(card.dataset.index, 10)];
                    if (el.baseCommand) el.baseCommand.value = payload.cmd;
                    markStale();
                    toast(`Loaded: ${payload.name}`, 'info');
                });
            });
        }

        async function handleSubmit(event) {
            event.preventDefault();
            const command = el.baseCommand ? el.baseCommand.value.trim() : '';
            const techniques = Array.from(state.selected);

            if (!command) return toast('Enter a base command first', 'warning');
            if (techniques.length === 0) return toast('Select at least one technique', 'warning');

            el.submit.disabled = true;
            el.submit.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Generating...';

            try {
                const response = await fetch('/api/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        base_command: command,
                        selected_techniques: techniques,
                        chain: !!(el.chain && el.chain.checked)
                    })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.detail || 'Request failed');

                state.lastBaseCommand = command;
                renderResults(data.results);
                if (el.resultSearch) el.resultSearch.value = '';
                toast(`Generated ${data.count} payload(s)`, 'success');
            } catch (err) {
                console.error(err);
                toast(`Error: ${err.message}`, 'danger');
            } finally {
                el.submit.disabled = false;
                el.submit.innerHTML = '<i class="bi bi-send"></i> Generate';
            }
        }

        function renderResults(results) {
            state.results = results || [];
            if (!el.resultsBody) return;
            el.resultsBody.innerHTML = state.results.map((result, i) => `
                <tr>
                    <td>${result.step || i + 1}${result.final ? ' <i class="bi bi-flag-fill text-success" title="Final payload"></i>' : ''}</td>
                    <td>
                        <strong>${escapeHtml(result.technique)}</strong>
                        <div class="small text-muted">${escapeHtml(result.category_name || '')}</div>
                    </td>
                    <td><code>${escapeHtml(result.example)}</code></td>
                    <td class="small">
                        ${escapeHtml(result.description)}
                        ${result.notes ? `<div class="text-warning mt-1"><i class="bi bi-info-circle"></i> ${escapeHtml(result.notes)}</div>` : ''}
                        ${result.difficulty ? `<div><span class="badge difficulty-badge difficulty-${escapeHtml(result.difficulty)}">${escapeHtml(result.difficulty)}</span></div>` : ''}
                    </td>
                    <td>
                        <button class="btn btn-sm btn-outline-info copy-result" data-index="${i}" title="Copy payload">
                            <i class="bi bi-clipboard"></i>
                        </button>
                    </td>
                </tr>`).join('');

            el.resultsBody.querySelectorAll('.copy-result').forEach(btn => {
                btn.addEventListener('click', () => copyText(state.results[parseInt(btn.dataset.index, 10)].example));
            });

            if (el.resultCount) el.resultCount.textContent = state.results.length;
            clearStale();
            if (el.resultsCard) {
                el.resultsCard.style.display = 'block';
                el.resultsCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }

            const final = state.results.length && state.results[state.results.length - 1].final;
            if (el.finalBox && el.finalPayload) {
                el.finalBox.classList.toggle('d-none', !final);
                if (final) el.finalPayload.textContent = state.results[state.results.length - 1].example;
            }
            filterResults();
        }

        function filterResults() {
            const query = (el.resultSearch ? el.resultSearch.value : '').trim().toLowerCase();
            let visible = 0;
            Array.from(el.resultsBody.querySelectorAll('tr')).forEach(row => {
                const match = !query || row.textContent.toLowerCase().includes(query);
                row.classList.toggle('d-none', !match);
                if (match) visible++;
            });
            if (el.resultsEmpty) el.resultsEmpty.classList.toggle('d-none', visible > 0);
        }

        function copyAllResults() {
            if (!state.results.length) return toast('No results to copy', 'warning');
            const chained = !!(el.chain && el.chain.checked);
            if (chained) {
                copyText(state.results[state.results.length - 1].example);
                return toast('Final payload copied', 'success');
            }
            copyText(state.results.map(r => r.example).join('\n'));
            toast(`Copied ${state.results.length} payload(s)`, 'success');
        }

        function copyText(text) {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
            } else {
                fallbackCopy(text);
            }
        }

        function fallbackCopy(text) {
            const area = document.createElement('textarea');
            area.value = text;
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            try { document.execCommand('copy'); } catch (e) { /* ignore */ }
            document.body.removeChild(area);
        }

        function exportResults(format) {
            if (!state.results.length) return toast('Nothing to export', 'warning');
            let content = '';
            let mime = 'text/plain';
            let extension = format;

            if (format === 'json') {
                content = JSON.stringify({
                    base_command: state.lastBaseCommand,
                    chain: !!(el.chain && el.chain.checked),
                    results: state.results
                }, null, 2);
                mime = 'application/json';
            } else if (format === 'csv') {
                const rows = [['#', 'Technique', 'Category', 'Payload', 'Notes']];
                state.results.forEach((r, i) => rows.push([
                    r.step || i + 1, r.technique, r.category_name, r.example, r.notes
                ]));
                content = rows.map(row => row.map(cell => `"${String(cell == null ? '' : cell).replace(/"/g, '""')}"`).join(',')).join('\n');
                mime = 'text/csv';
            } else {
                content = `# Base command: ${state.lastBaseCommand}\n\n` +
                    state.results.map((r, i) => `#${r.step || i + 1} [${r.technique}]\n${r.example}\n`).join('\n');
                extension = 'txt';
            }

            const blob = new Blob([content], { type: mime + ';charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `obfuscated-commands.${extension}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            toast(`Exported ${format.toUpperCase()}`, 'success');
        }

        function escapeHtml(value) {
            const div = document.createElement('div');
            div.textContent = value == null ? '' : String(value);
            return div.innerHTML;
        }

        function toast(message, type) {
            let container = document.querySelector('.toast-container');
            if (!container) {
                container = document.createElement('div');
                container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
                document.body.appendChild(container);
            }
            const colors = {
                success: 'bg-success', danger: 'bg-danger',
                warning: 'bg-warning text-dark', info: 'bg-info text-dark'
            };
            const color = colors[type] || colors.info;
            const node = document.createElement('div');
            node.className = `toast ${color}`;
            node.setAttribute('role', 'alert');
            node.innerHTML = `
                <div class="toast-header ${color} text-white">
                    <strong class="me-auto">CMD Obfuscator</strong>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
                </div>
                <div class="toast-body">${escapeHtml(message)}</div>`;
            container.appendChild(node);
            const instance = new bootstrap.Toast(node, { delay: 3000 });
            instance.show();
            node.addEventListener('hidden.bs.toast', () => node.remove());
        }

        window.CMDObfuscator = { state, toast, applyFilters };
    });
})();
