const STORAGE_KEY = "lcm_shipments_demo_v1";

let shipments = loadShipments();
let currentShipmentId = null;

const $ = (id) => document.getElementById(id);

function loadShipments() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveShipments() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(shipments));
}

function nextId(items) {
  return items.length ? Math.max(...items.map(item => item.id)) + 1 : 1;
}

function currentShipment() {
  return shipments.find(shipment => shipment.id === currentShipmentId);
}

function formatNumber(value, decimals = 2) {
  return Number(value || 0).toLocaleString("es-PE", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

function formatMoney(amount, currency) {
  return `${currency} ${formatNumber(amount, 2)}`;
}

function formatDate(date) {
  if (!date) return "—";
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2600);
}

function shipmentTotals(shipment) {
  const totalWeight = shipment.orders.reduce(
    (sum, order) => sum + Number(order.grossWeight), 0
  );

  const totalBoxes = shipment.orders.reduce(
    (sum, order) => sum + Number(order.boxes), 0
  );

  const totalsByCurrency = {};
  shipment.costs.forEach(cost => {
    totalsByCurrency[cost.currency] =
      (totalsByCurrency[cost.currency] || 0) + Number(cost.amount);
  });

  return { totalWeight, totalBoxes, totalsByCurrency };
}

function totalsText(totalsByCurrency) {
  const entries = Object.entries(totalsByCurrency);
  return entries.length
    ? entries.map(([currency, amount]) => formatMoney(amount, currency)).join(" · ")
    : "Sin costos";
}

function renderSidebar() {
  const container = $("listaEmbarques");

  if (!shipments.length) {
    container.innerHTML = '<div style="color:rgba(255,255,255,.45);font-size:13px;text-align:center;padding:14px">Aún no hay embarques.</div>';
    return;
  }

  container.innerHTML = [...shipments]
    .sort((a, b) => b.id - a.id)
    .map(shipment => {
      const totals = shipmentTotals(shipment);
      return `
        <button class="shipment-button ${shipment.id === currentShipmentId ? "active" : ""}"
          data-shipment="${shipment.id}">
          <strong>${escapeHtml(shipment.awb)}</strong>
          <span>${shipment.orders.length} pedido(s) · ${formatNumber(totals.totalWeight)} kg</span>
        </button>
      `;
    })
    .join("");

  document.querySelectorAll("[data-shipment]").forEach(button => {
    button.addEventListener("click", () => openShipment(Number(button.dataset.shipment)));
  });
}

function openShipment(id) {
  currentShipmentId = id;
  $("vistaInicio").classList.add("hidden");
  $("vistaEmbarque").classList.remove("hidden");
  renderShipment();
  renderSidebar();
}

function renderShipment() {
  const shipment = currentShipment();
  if (!shipment) return;

  const totals = shipmentTotals(shipment);

  $("tituloPagina").textContent = `Embarque ${shipment.awb}`;
  $("awbActual").textContent = shipment.awb;
  $("metaEmbarque").textContent =
    `${shipment.orders.length} pedido(s) · ${shipment.costs.length} costo(s)`;

  $("pesoTotal").textContent = `${formatNumber(totals.totalWeight)} kg`;
  $("cajasTotal").textContent = totals.totalBoxes.toLocaleString("es-PE");
  $("costoTotal").textContent = totalsText(totals.totalsByCurrency);

  renderOrders(shipment, totals.totalWeight);
  renderCosts(shipment);
  renderDistribution(shipment, totals.totalWeight);
}

function renderOrders(shipment, totalWeight) {
  $("sinPedidos").style.display = shipment.orders.length ? "none" : "block";

  $("tablaPedidos").innerHTML = shipment.orders.map(order => {
    const percentage = totalWeight > 0
      ? (Number(order.grossWeight) / totalWeight) * 100
      : 0;

    return `
      <tr>
        <td><strong>${escapeHtml(order.name)}</strong></td>
        <td>${escapeHtml(order.crop)}</td>
        <td>${escapeHtml(order.configuration || "—")}</td>
        <td>${Number(order.boxes).toLocaleString("es-PE")}</td>
        <td>${formatNumber(order.grossWeight)} kg</td>
        <td><span class="badge">${formatNumber(percentage)}%</span></td>
        <td>
          <button class="edit-button" data-edit-order="${order.id}">Editar</button>
          <button class="delete-button" data-delete-order="${order.id}">Eliminar</button>
        </td>
      </tr>
    `;
  }).join("");


  document.querySelectorAll("[data-edit-order]").forEach(button => {
    button.addEventListener("click", () => {
      const order = shipment.orders.find(
        item => item.id === Number(button.dataset.editOrder)
      );

      if (!order) return;

      $("editPedidoId").value = order.id;
      $("inputPedido").value = order.name;
      $("inputCultivo").value = order.crop;
      $("inputConfiguracion").value = order.configuration || "";
      $("inputCajas").value = order.boxes;
      $("inputPeso").value = order.grossWeight;
      $("tituloModalPedido").textContent = "Editar pedido";
      $("btnGuardarPedido").textContent = "Guardar cambios";
      showModal("modalPedido");
    });
  });

  document.querySelectorAll("[data-delete-order]").forEach(button => {
    button.addEventListener("click", () => {
      if (!confirm("¿Eliminar este pedido?")) return;
      shipment.orders = shipment.orders.filter(
        order => order.id !== Number(button.dataset.deleteOrder)
      );
      saveShipments();
      renderShipment();
      renderSidebar();
      toast("Pedido eliminado");
    });
  });
}

function renderCosts(shipment) {
  $("sinCostos").style.display = shipment.costs.length ? "none" : "block";

  $("tablaCostos").innerHTML = shipment.costs.map(cost => `
    <tr>
      <td><strong>${escapeHtml(cost.concept)}</strong></td>
      <td><strong>${formatMoney(cost.amount, cost.currency)}</strong></td>
      <td>${escapeHtml(cost.currency)}</td>
      <td>${escapeHtml(cost.document || "—")}</td>
      <td>${formatDate(cost.date)}</td>
      <td>
      <button class="edit-button" data-edit-cost="${cost.id}">Editar</button>
      <button class="delete-button" data-delete-cost="${cost.id}">Eliminar</button>
    </td>
    </tr>
  `).join("");


  document.querySelectorAll("[data-edit-cost]").forEach(button => {
    button.addEventListener("click", () => {
      const cost = shipment.costs.find(
        item => item.id === Number(button.dataset.editCost)
      );

      if (!cost) return;

      $("editCostoId").value = cost.id;
      $("inputConcepto").value = cost.concept;
      $("inputMonto").value = cost.amount;
      $("inputMoneda").value = cost.currency;
      $("inputDocumento").value = cost.document || "";
      $("inputFecha").value = cost.date;
      $("tituloModalCosto").textContent = "Editar costo logístico";
      $("btnGuardarCosto").textContent = "Guardar cambios";
      showModal("modalCosto");
    });
  });

  document.querySelectorAll("[data-delete-cost]").forEach(button => {
    button.addEventListener("click", () => {
      if (!confirm("¿Eliminar este costo?")) return;
      shipment.costs = shipment.costs.filter(
        cost => cost.id !== Number(button.dataset.deleteCost)
      );
      saveShipments();
      renderShipment();
      toast("Costo eliminado");
    });
  });
}

function renderDistribution(shipment, totalWeight) {
  const hasData = shipment.orders.length && shipment.costs.length;
  $("sinDistribucion").style.display = hasData ? "none" : "block";
  $("distribucion").innerHTML = "";

  if (!hasData) return;

  $("distribucion").innerHTML = shipment.orders.map(order => {
    const participation = Number(order.grossWeight) / totalWeight;
    const percentage = participation * 100;
    const totalsForOrder = {};

    const rows = shipment.costs.map(cost => {
      const allocated = Number(cost.amount) * participation;

      totalsForOrder[cost.currency] =
        (totalsForOrder[cost.currency] || 0) + allocated;

      return `
        <tr>
          <td>${escapeHtml(cost.concept)}</td>
          <td>${formatMoney(cost.amount, cost.currency)}</td>
          <td>${formatNumber(percentage)}%</td>
          <td><strong>${formatMoney(allocated, cost.currency)}</strong></td>
        </tr>
      `;
    }).join("");

    return `
      <article class="distribution-card">
        <div class="distribution-header">
          <div>
            <h4>${escapeHtml(order.name)} · ${escapeHtml(order.crop)}</h4>
            <p>${formatNumber(order.grossWeight)} kg · ${formatNumber(percentage)}% del peso</p>
          </div>
          <div class="distribution-total">
            <span>Costo total asignado</span>
            <strong>${totalsText(totalsForOrder)}</strong>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Concepto</th>
              <th>Costo embarque</th>
              <th>Participación</th>
              <th>Costo asignado</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </article>
    `;
  }).join("");
}

function showModal(id) {
  $(id).showModal();
}

function closeModal(id) {
  $(id).close();
}

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => closeModal(button.dataset.close));
});

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(tab => tab.classList.remove("active"));
    document.querySelectorAll(".panel").forEach(panel => panel.classList.add("hidden"));

    button.classList.add("active");
    $(button.dataset.target).classList.remove("hidden");
  });
});

$("btnNuevoEmbarque").addEventListener("click", () => {
  $("formEmbarque").reset();
  showModal("modalEmbarque");
});

$("btnInicioNuevo").addEventListener("click", () => {
  $("formEmbarque").reset();
  showModal("modalEmbarque");
});

$("btnAgregarPedido").addEventListener("click", () => {
  $("formPedido").reset();
  $("editPedidoId").value = "";
  $("tituloModalPedido").textContent = "Agregar pedido";
  $("btnGuardarPedido").textContent = "Guardar pedido";
  showModal("modalPedido");
});

$("btnAgregarCosto").addEventListener("click", () => {
  $("formCosto").reset();
  $("editCostoId").value = "";
  $("tituloModalCosto").textContent = "Agregar costo logístico";
  $("btnGuardarCosto").textContent = "Guardar costo";
  $("inputMoneda").value = "USD";
  $("inputFecha").value = new Date().toISOString().slice(0, 10);
  showModal("modalCosto");
});

$("formEmbarque").addEventListener("submit", event => {
  event.preventDefault();

  const awb = $("inputAwb").value.trim();

  if (shipments.some(shipment => shipment.awb.toLowerCase() === awb.toLowerCase())) {
    alert("Ese AWB ya se encuentra registrado.");
    return;
  }

  const shipment = {
    id: nextId(shipments),
    awb,
    createdAt: new Date().toISOString(),
    orders: [],
    costs: []
  };

  shipments.push(shipment);
  saveShipments();
  closeModal("modalEmbarque");
  openShipment(shipment.id);
  toast("Embarque creado");
});

$("formPedido").addEventListener("submit", event => {
  event.preventDefault();

  const shipment = currentShipment();
  const editId = Number($("editPedidoId").value);

  const orderData = {
    name: $("inputPedido").value.trim(),
    crop: $("inputCultivo").value.trim(),
    configuration: $("inputConfiguracion").value.trim(),
    boxes: Number($("inputCajas").value),
    grossWeight: Number($("inputPeso").value)
  };

  if (editId) {
    const order = shipment.orders.find(item => item.id === editId);
    if (order) Object.assign(order, orderData);
  } else {
    shipment.orders.push({
      id: nextId(shipment.orders),
      ...orderData
    });
  }

  saveShipments();
  closeModal("modalPedido");
  renderShipment();
  renderSidebar();
  toast(editId ? "Pedido actualizado" : "Pedido agregado");
});

$("formCosto").addEventListener("submit", event => {
  event.preventDefault();

  const shipment = currentShipment();
  const editId = Number($("editCostoId").value);

  const costData = {
    concept: $("inputConcepto").value.trim(),
    amount: Number($("inputMonto").value),
    currency: $("inputMoneda").value,
    document: $("inputDocumento").value.trim(),
    date: $("inputFecha").value
  };

  if (editId) {
    const cost = shipment.costs.find(item => item.id === editId);
    if (cost) Object.assign(cost, costData);
  } else {
    shipment.costs.push({
      id: nextId(shipment.costs),
      ...costData
    });
  }

  saveShipments();
  closeModal("modalCosto");
  renderShipment();
  toast(editId ? "Costo actualizado y redistribuido" : "Costo agregado y distribuido");
});

function loadDemo() {
  let shipment = shipments.find(item => item.awb === "172-00000000");

  if (!shipment) {
    shipment = {
      id: nextId(shipments),
      awb: "172-00000000",
      createdAt: new Date().toISOString(),
      orders: [],
      costs: []
    };
    shipments.push(shipment);
  }

  shipment.orders = [
    {
      id: 1,
      name: "Pedido 1",
      crop: "Higo",
      configuration: "Caja exportación",
      boxes: 176,
      grossWeight: 364
    },
    {
      id: 2,
      name: "Pedido 2",
      crop: "Higo",
      configuration: "Caja exportación",
      boxes: 374,
      grossWeight: 476
    }
  ];

  shipment.costs = [
    {
      id: 1,
      concept: "Flete aéreo",
      amount: 1848,
      currency: "USD",
      document: "FLETE-DEMO-001",
      date: new Date().toISOString().slice(0, 10)
    }
  ];

  saveShipments();
  openShipment(shipment.id);
  toast("Caso de ejemplo cargado");
}

$("btnCasoDemo").addEventListener("click", loadDemo);
$("btnInicioDemo").addEventListener("click", loadDemo);

renderSidebar();