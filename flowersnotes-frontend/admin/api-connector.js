// ============================================================
//  FlowersNotes — Admin API Connector
//  Pega este archivo en tu carpeta admin/ y agrégalo al <head>
//  de index.html ANTES de script.js:
//    <script src="./api-connector.js"></script>
// ============================================================

const API_BASE = 'http://localhost:3001/api';

// ── 1. VERIFICAR SESIÓN ADMIN ────────────────────────────────
const _fnToken = localStorage.getItem('fn_token');
const _fnUser  = JSON.parse(localStorage.getItem('fn_usuario') || 'null');

if (!_fnToken || !_fnUser || _fnUser.rol !== 'admin') {
    // No hay sesión de admin → ir al login
    window.location.href = '../login.html';
}

// ── 2. MOSTRAR NOMBRE EN EL PANEL DERECHO ───────────────────
document.addEventListener('DOMContentLoaded', () => {
    const nameEl = document.querySelector('.right .top .info p b');
    if (nameEl) nameEl.textContent = (_fnUser?.nombre || 'Admin').split(' ')[0];
});

// ── 3. HELPER: fetch autenticado ─────────────────────────────
window.apiFetch = async function(path, opts = {}) {
    const res = await fetch(API_BASE + path, {
        ...opts,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + _fnToken,
            ...(opts.headers || {})
        }
    });
    if (res.status === 401) {
        localStorage.clear();
        window.location.href = '../login.html';
    }
    return res.json();
};

// ── 4. LOGOUT CONECTADO AL LINK "SALIR" ─────────────────────
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('aside .sidebar a').forEach(link => {
        if (link.querySelector('h3')?.textContent?.trim() === 'Salir') {
            link.addEventListener('click', e => {
                e.preventDefault();
                localStorage.removeItem('fn_token');
                localStorage.removeItem('fn_usuario');
                window.location.href = '../login.html';
            });
        }
    });
});

// ── 5. SINCRONIZAR DATOS DEL SERVIDOR ────────────────────────
// Llama estas funciones después de que tu script.js defina los arrays

window.syncFromServer = async function() {
    try {
        // Pedidos
        const pedidosData = await apiFetch('/orders');
        ordenes.length = 0;
        pedidosData.forEach(p => {
            const estadoClass = p.estado === 'Pagado' ? 'paid' : p.estado === 'Declinado' ? 'declined' : '';
            const nombreItems = (p.items||[]).map(i => i.nombre).join(', ') || 'Pedido #' + p.id;
            ordenes.push({
                producto:    nombreItems,
                codigo:      String(p.id),
                cantidad:    (p.items||[]).reduce((s, i) => s + i.cantidad, 0) || 1,
                estado:      p.estado,
                estadoClass: estadoClass,
                total:       Number(p.total),
                cliente:     p.cliente_nombre || '—',
            });
        });

        // Productos
        const prodData = await apiFetch('/products');
        productos.length = 0;
        prodData.forEach(p => productos.push({
            id:        p.id,
            nombre:    p.nombre,
            codigo:    p.codigo,
            precio:    Number(p.precio),
            stock:     p.stock,
            categoria: p.categoria,
            emoji:     p.emoji || '🌸',
        }));

        // Clientes
        const cliData = await apiFetch('/clients');
        clientes.length = 0;
        cliData.forEach(c => clientes.push({
            nombre:  c.nombre,
            email:   c.email,
            ciudad:  c.ciudad || '—',
            telefono:c.telefono || '—',
            pedidos: Number(c.total_pedidos) || 0,
        }));

        console.log(`✅ FlowersNotes: ${ordenes.length} pedidos, ${productos.length} productos, ${clientes.length} clientes sincronizados.`);
    } catch (e) {
        console.warn('⚠ No se pudo sincronizar con el servidor:', e.message);
    }
};

// ── 6. CAMBIAR ESTADO DE PEDIDO DESDE EL MODAL ───────────────
// Úsala así en el modal de detalles:
//   window.cambiarEstado('1515', 'Pagado');
window.cambiarEstado = async function(codigo, nuevoEstado) {
    try {
        await apiFetch(`/orders/${codigo}`, {
            method: 'PUT',
            body: JSON.stringify({ estado: nuevoEstado })
        });
        await syncFromServer();
        // Re-renderizar la sección activa
        const activo = [...document.querySelectorAll('aside .sidebar a')]
            .find(l => l.classList.contains('active'))
            ?.querySelector('h3')?.textContent?.trim();
        if (activo && window.navegarA) navegarA(activo);
    } catch (e) {
        alert('Error al actualizar estado: ' + e.message);
    }
};

// ── 7. SINCRONIZACIÓN AUTOMÁTICA AL CARGAR ───────────────────
// Se ejecuta después de que script.js haya definido los arrays
window.addEventListener('load', () => {
    if (typeof ordenes !== 'undefined') {
        syncFromServer();
    }
});
