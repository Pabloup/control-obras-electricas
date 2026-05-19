// 1. IMPORTACIONES DE FIREBASE (MÓDULOS ESPECÍFICOS)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, addDoc, onSnapshot, query, orderBy, doc, updateDoc, writeBatch, getDocs, where } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// 2. CONFIGURACIÓN DE TU FIREBASE
const firebaseConfig = {
    apiKey: "AIzaSyAUCj8aMEuk7moPUnd4zgimHc9KX6XjfBQ",
    authDomain: "app-electricidad-8e113.firebaseapp.com",
    projectId: "app-electricidad-8e113",
    storageBucket: "app-electricidad-8e113.firebasestorage.app",
    messagingSenderId: "550815404569",
    appId: "1:550815404569:web:6c6bac6002ae6103a79088",
    measurementId: "G-1SR2B2TTFB"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

let usuarioActualEmail = "";
let unsubscribeTrabajos = null; 
let registrosBorrador = [];

// 3. FUNCIÓN: INICIAR SESIÓN
window.iniciarSesion = async () => {
    const email = document.getElementById('login-email').value;
    const pass = document.getElementById('login-password').value;
    if (!email || !pass) return alert("Por favor, completa todos los campos.");
    try {
        await signInWithEmailAndPassword(auth, email, pass);
        document.getElementById('login-email').value = "";
        document.getElementById('login-password').value = "";
    } catch (e) {
        console.error(e);
        alert("Error al ingresar: Verificá el correo o la contraseña.");
    }
};

// 4. FUNCIÓN: CERRAR SESIÓN
window.cerrarSesion = async () => {
    try {
        if (unsubscribeTrabajos) unsubscribeTrabajos(); 
        await signOut(auth);
    } catch (e) { console.error(e); }
};

// 5. FUNCIÓN: GUARDAR TAREA
window.guardarTarea = async () => {
    const operario = document.getElementById('select-operario').value;
    const fecha = document.getElementById('fecha-tarea').value;
    const desc = document.getElementById('descripcion-tarea').value;

    if (!desc || !fecha) return alert("Por favor, escribí una descripción y elegí una fecha.");

    try {
        await addDoc(collection(db, "trabajos"), {
            operario, fecha, descripcion: desc, leido: false, creado: new Date()
        });
        alert("✅ Tarea guardada en la nube");
        document.getElementById('descripcion-tarea').value = "";
        
        const divWhatsapp = document.getElementById('contenedor-whatsapp');
        const mensaje = encodeURIComponent(`⚡ Hola! Te asigné una tarea para el ${fecha}:\n"${desc}"\n\nPor favor, ingresá a la app para confirmarla.`);
        divWhatsapp.innerHTML = `<a href="https://wa.me/?text=${mensaje}" target="_blank" style="display: block; text-align: center; background: #25D366; color: white; text-decoration: none; padding: 12px; border-radius: 4px; font-weight: bold; margin-top: 10px;">🟢 Compartir por WhatsApp</a>`;
        divWhatsapp.style.display = "block"; 
    } catch (e) { console.error(e); }
};

// 6. FUNCIÓN: CONFIRMAR RECEPCIÓN
window.confirmarTarea = async (idTarea) => {
    try {
        await updateDoc(doc(db, "trabajos", idTarea), { leido: true });
        alert("¡Recibido!");
    } catch (e) { console.error(e); }
};

// 7. FUNCIÓN: ESCUCHAR TRABAJOS EN TIEMPO REAL
window.escucharTrabajos = () => {
    const contenedor = document.getElementById('lista-trabajos');
    const q = query(collection(db, "trabajos"), orderBy("fecha", "asc"));

    unsubscribeTrabajos = onSnapshot(q, (querySnapshot) => {
        contenedor.innerHTML = "";
        querySnapshot.forEach((docSnap) => {
            const t = docSnap.data();
            const id = docSnap.id;

            if (usuarioActualEmail === "admin@electricidad.com" || t.operario === usuarioActualEmail) {
                let btnConfirmar = (!t.leido && usuarioActualEmail !== "admin@electricidad.com") 
                    ? `<button onclick="confirmarTarea('${id}')" style="background:#27ae60; color:white; border:none; padding:8px 12px; border-radius:4px; cursor:pointer; margin-top:10px;">Confirmar Recepción</button>` : "";

                contenedor.innerHTML += `
                    <div class="card" id="tarea-${id}" style="border-left: 5px solid ${t.leido ? '#55efc4' : '#f1c40f'}; margin-bottom: 15px; padding: 15px; background: #fff; border-radius: 5px;">
                        <div style="display:flex; justify-content:space-between; align-items: center;">
                            <strong>📅 ${t.fecha}</strong>
                            <span class="badge ${t.leido ? 'leido' : 'pendiente'}" style="padding: 3px 8px; border-radius: 3px; font-size: 12px; background: ${t.leido ? '#e6fffa' : '#fff9db'}; color: ${t.leido ? '#00b894' : '#f39c12'}; font-weight: bold;">
                                ${t.leido ? '✓ Recibido' : '⏳ Pendiente'}
                            </span>
                        </div>
                        <p style="margin: 10px 0;"><strong>Asignado a:</strong> ${t.operario}</p>
                        <p style="color: #333; background: #f1f2f6; padding: 10px; border-radius: 5px;">${t.descripcion}</p>
                        ${btnConfirmar}
                    </div>`;
            }
        });
        if (contenedor.innerHTML === "") contenedor.innerHTML = "<p>No tienes tareas programadas.</p>";
    });
};

// ==========================================
// MÓDULO: PARTE DIARIO DE HORAS & EXPORTACIÓN
// ==========================================

function decimalAFormatReloj(decimal) {
    const horas = Math.floor(decimal);
    const minutos = Math.round((decimal - horas) * 60);
    return `${horas}h ${minutos < 10 ? '0' + minutos : minutos}m`;
}

function obtenerNombreDia(fechaCadena) {
    const parts = fechaCadena.split('-');
    const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
    const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    return dias[dateObj.getDay()];
}

function obtenerNumeroSemana(fecha) {
    const d = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const numeroSemana = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${numeroSemana < 10 ? '0' + numeroSemana : numeroSemana}`;
}

window.agregarRegistroLista = () => {
    const operario = document.getElementById('horas-operario').value;
    const fechaRaw = document.getElementById('horas-fecha').value;
    const lugar = document.getElementById('horas-lugar').value;
    const horas = parseFloat(document.getElementById('horas-cantidad').value);
    const comentario = document.getElementById('horas-comentario').value;

    if (!fechaRaw || !lugar) return alert("Por favor selecciona una fecha y escribe un lugar.");

    const [year, month, day] = fechaRaw.split('-');
    
    registrosBorrador.push({
        id: Date.now(), operario, fechaRaw,
        fechaVisual: `${day}/${month}`,
        diaNombre: obtenerNombreDia(fechaRaw),
        lugar, horas, comentario
    });

    renderizarTablaBorrador();
    document.getElementById('horas-lugar').value = "";
    document.getElementById('horas-comentario').value = "";
};

function renderizarTablaBorrador() {
    const tbody = document.getElementById('tbody-registros');
    const labelTotal = document.getElementById('total-horas-acumuladas');
    const btnGuardar = document.getElementById('btn-guardar-firebase');
    
    tbody.innerHTML = "";
    let acumulado = 0;
    registrosBorrador.sort((a,b) => new Date(a.fechaRaw) - new Date(b.fechaRaw));

    registrosBorrador.forEach(reg => {
        acumulado += reg.horas;
        tbody.innerHTML += `
            <tr style="border-bottom: 1px solid #ccc;">
                <td style="padding: 8px;">${reg.diaNombre} ${reg.fechaVisual}</td>
                <td style="padding: 8px;"><strong>${reg.lugar}</strong></td>
                <td style="padding: 8px; color:#555; font-size:12px;">${reg.comentario || '-'}</td>
                <td style="padding: 8px; text-align: right; font-weight:bold;">${decimalAFormatReloj(reg.horas)}</td>
                <td style="padding: 8px; text-align: center;">
                    <button style="background:#e74c3c; color:white; padding:2px 6px; font-size:11px; height:auto; width:auto; margin:0;" onclick="eliminarFilaBorrador(${reg.id})">X</button>
                </td>
            </tr>`;
    });
    labelTotal.innerText = decimalAFormatReloj(acumulado);
    btnGuardar.disabled = registrosBorrador.length === 0;
}

window.eliminarFilaBorrador = (id) => {
    registrosBorrador = registrosBorrador.filter(r => r.id !== id);
    renderizarTablaBorrador();
};

window.guardarJornadaFirebase = async () => {
    const btnGuardar = document.getElementById('btn-guardar-firebase');
    btnGuardar.disabled = true;
    btnGuardar.innerText = "Guardando...";

    try {
        const batch = writeBatch(db);
        const colRef = collection(db, "asistencias");

        registrosBorrador.forEach(reg => {
            const docRef = doc(colRef);
            const numeroSemana = obtenerNumeroSemana(new Date(reg.fechaRaw));
            batch.set(docRef, {
                empleadoId: reg.operario,
                fecha: reg.fechaRaw,
                fechaVisual: `${reg.diaNombre} ${reg.fechaVisual}`,
                semanaClave: numeroSemana,
                lugar: reg.lugar,
                horas: reg.horas,
                comentario: reg.comentario,
                creadoPor: usuarioActualEmail,
                timestamp: new Date().toISOString()
            });
        });

        await batch.commit();
        alert(`✅ Se registraron con éxito los ${registrosBorrador.length} tramos horarios.`);
        registrosBorrador = [];
        renderizarTablaBorrador();
    } catch (e) {
        console.error(e);
        alert("Error al subir partes diarios.");
    } finally {
        btnGuardar.innerText = "Guardar Jornada en Firebase";
    }
};

// --- EXPORTAR REPORTE MENSUAL AGRUPADO POR SEMANAS ---
window.exportarReporteExcel = async () => {
    const operarioSeleccionado = document.getElementById('horas-operario').value;
    const fechaBase = document.getElementById('horas-fecha').value; // Usamos el mes de la fecha seleccionada
    
    if (!fechaBase) return alert("Por favor, ingresá una fecha para saber qué mes descargar.");
    
    const [anio, mes] = fechaBase.split('-');
    const fechaInicio = `${anio}-${mes}-01`;
    const fechaFin = `${anio}-${mes}-31`;

    const btnExportar = document.getElementById('btn-exportar');
    btnExportar.innerText = "Procesando...";
    btnExportar.disabled = true;

    try {
        // Consultamos Firestore filtrando por empleado y por el rango de fechas del mes
        const q = query(
            collection(db, "asistencias"),
            where("empleadoId", "==", operarioSeleccionado),
            where("fecha", ">=", fechaInicio),
            where("fecha", "<=", fechaFin),
            orderBy("fecha", "asc")
        );

        const snap = await getDocs(q);
        if (snap.empty) {
            alert(`No se encontraron registros de horas para ${operarioSeleccionado} en el mes ${mes}/${anio}.`);
            btnExportar.innerText = "Descargar Reporte";
            btnExportar.disabled = false;
            return;
        }

        // Estructura de filas para el Excel
        let filasExcel = [];
        // Encabezados principales
        filasExcel.push(["REPORTE MENSUAL DE HORAS TRABAJADAS"]);
        filasExcel.push([`Operario: ${operarioSeleccionado}`]);
        filasExcel.push([`Período: ${mes} / ${anio}`]);
        filasExcel.push([]); // Celda en blanco separadora
        
        // Cabecera de la tabla de datos
        filasExcel.push(["Fecha/Día", "Lugar / Obra", "Comentario / Avance", "Horas (Reloj)"]);

        let subtotalSemanaActual = 0;
        let totalGeneralMes = 0;
        let semanaActualClave = null;

        snap.forEach((docSnap) => {
            const data = docSnap.data();

            // Detectar si cambiamos de bloque de semana para inyectar la fila de subtotal
            if (semanaActualClave !== null && semanaActualClave !== data.semanaClave) {
                filasExcel.push([`>> SUBTOTAL SEMANA (${semanaActualClave})`, "", "", decimalAFormatReloj(subtotalSemanaActual)]);
                filasExcel.push([]); // Espacio estético
                subtotalSemanaActual = 0;
            }

            semanaActualClave = data.semanaClave;
            subtotalSemanaActual += data.horas;
            totalGeneralMes += data.horas;

            // Inyectamos el registro cronológico del día
            filasExcel.push([
                data.fechaVisual,
                data.lugar,
                data.comentario || "-",
                decimalAFormatReloj(data.horas)
            ]);
        });

        // Al terminar el bucle, imprimimos el último subtotal de semana pendiente
        if (semanaActualClave !== null) {
            filasExcel.push([`>> SUBTOTAL SEMANA (${semanaActualClave})`, "", "", decimalAFormatReloj(subtotalSemanaActual)]);
            filasExcel.push([]);
        }

        // Fila final con el cierre del TOTAL MES
        filasExcel.push(["==============================", "==================", "=========", "========="]);
        filasExcel.push(["TOTAL HORAS ACUMULADAS EN EL MES", "", "", decimalAFormatReloj(totalGeneralMes)]);

        // Convertimos el array bidimensional en una hoja de SheetJS
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(filasExcel);
        XLSX.utils.book_append_sheet(wb, ws, "Parte Mensual");

        // Descargamos el archivo Excel real en la computadora o celular
        const nombreArchivo = `Reporte_${operarioSeleccionado.split('@')[0]}_${mes}_${anio}.xlsx`;
        XLSX.writeFile(wb, nombreArchivo);

    } catch (e) {
        console.error("Error al generar reporte: ", e);
        alert("Ocurrió un error al compilar el archivo Excel.");
    } finally {
        btnExportar.innerText = "Descargar Reporte";
        btnExportar.disabled = false;
    }
};

// 8. CONTROLADOR DE ESTADO DE AUTENTICACIÓN
document.addEventListener("DOMContentLoaded", () => {
    document.getElementById('btn-login').addEventListener('click', window.iniciarSesion);
    document.getElementById('btn-logout').addEventListener('click', window.cerrarSesion);
    document.getElementById('btn-guardar').addEventListener('click', window.guardarTarea);
    
    document.getElementById('btn-agregar-lista').addEventListener('click', window.agregarRegistroLista);
    document.getElementById('btn-guardar-firebase').addEventListener('click', window.guardarJornadaFirebase);
    
    // Conectamos el botón naranja a nuestra nueva función inteligente
    document.getElementById('btn-exportar').addEventListener('click', window.exportarReporteExcel);

    document.getElementById('horas-fecha').value = new Date().toISOString().split('T')[0];

    onAuthStateChanged(auth, (user) => {
        const seccionLogin = document.getElementById('seccion-login');
        const contenidoApp = document.getElementById('contenido-app');
        const vistaAdmin = document.getElementById('vista-admin');
        const txtUsuarioActivo = document.getElementById('usuario-activo');
        const divWhatsapp = document.getElementById('contenedor-whatsapp');

        if (user) {
            usuarioActualEmail = user.email;
            txtUsuarioActivo.innerText = user.email;

            seccionLogin.style.display = "none";
            contenidoApp.style.display = "block";

            if (user.email === "admin@electricidad.com") {
                vistaAdmin.style.display = "block";
            } else {
                vistaAdmin.style.display = "none";
            }

            window.escucharTrabajos();
        } else {
            usuarioActualEmail = "";
            seccionLogin.style.display = "block";
            contenidoApp.style.display = "none";
            if (divWhatsapp) divWhatsapp.style.display = "none";
        }
    });
});