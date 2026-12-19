# Guía breve de demostración

## Preparación local

Desde la raíz del proyecto:

```powershell
npm.cmd run build:frontend
npm.cmd run start:local
```

Abrir http://localhost:3000.

Para desarrollar con Vite, iniciar el backend y ejecutar en otra terminal:

```powershell
npm.cmd run dev:frontend
```

En ese caso, abrir http://localhost:5173.

Comprobar la fecha del servidor, la fecha base y la zona horaria.
Reiniciar el backend si los datos generados quedaron desactualizados.

La interfaz inicia en inglés y permite cambiar a español.
El selector cambia los textos de la interfaz; no traduce mensajes anteriores.

Enviar mensajes al agente consume saldo de OpenAI. Consultar las vistas
del CRM y reiniciar la conversación no llama al modelo.

La demo está desplegada en Render e incluye el CRM bilingüe y la página
de presentación:
[Abrir la demo](https://gym-ai-assistant-k9b7.onrender.com).

## Recorrido de 2–3 minutos

### 1. Presentación

La aplicación abre en About this demo / Acerca de esta demo. Mostrar los
tres bloques sobre el proyecto, Function Calling y MCP, y el alcance.
El enlace a GitHub permite explorar el código en otra pestaña.

“Este proyecto combina un CRM de consulta con un asistente de gimnasio.
El modelo interpreta preguntas y redacta respuestas. El backend consulta
datos ficticios y calcula disponibilidad y posiciones.”

Pulsar Try the assistant / Probar el asistente para ir al Dashboard.

### 2. Dashboard y herramientas

Enviar una de estas preguntas:

> Which classes have available spots tomorrow?

> ¿Qué clases tienen lugares disponibles mañana?

Con una fecha base actualizada, debe devolver Strength Training de
18:00 a 19:00, hora de Asunción, con dos lugares disponibles.

Mostrar el formato de la respuesta y abrir Tools used / Herramientas
utilizadas para explicar el nombre, estado, argumentos y resultado resumido.

### 3. Recorrido del CRM

- Events / Clases: mostrar disponibilidad y filtrar por Yoga.
- Customers / Clientes: seleccionar customer-001 y mostrar su reserva;
  customer-002 no tiene próximas reservas confirmadas.
- Waitlists / Listas de espera: seleccionar Yoga y mostrar dos personas,
  sus nombres, IDs y posiciones. Strength Training tiene lista vacía.

“Estas vistas consultan directamente la API y no necesitan llamar al modelo.
Los IDs permiten distinguir a clientes con el mismo nombre.”

Cambiar entre EN/ES para mostrar las etiquetas bilingües.

### 4. Continuidad y cierre

Volver al Dashboard: la conversación permanece.

Si hay tiempo, consultar las reservas de Emma Wilson y aclarar:

> Me refiero al cliente customer-001.

El asistente debe pedir aclaración antes de elegir entre clientes homónimos.

Pulsar New conversation / Nueva conversación y comprobar que se limpien
los mensajes y el borrador.

“El sistema es de solo consulta. Incluye validación, límites de uso y
diagnósticos; las sesiones y los contadores viven en memoria.”

## Mostrar MCP como alternativa

Detener el backend y ejecutar:

```powershell
$env:EVENT_SEARCH_MODE = 'mcp'
npm.cmd run start:local
```

Confirmar Event search mode: mcp en el registro de inicio y repetir la
pregunta de disponibilidad.

“En este modo, search_events usa un servidor MCP local por stdio.
Las herramientas de reservas y espera siguen ejecutándose directamente.
Las vistas del CRM utilizan los endpoints HTTP.”

El panel identifica la herramienta; el transporte se confirma en la
configuración y el registro del backend.

Al terminar, detener los servidores con Ctrl+C. Si se utilizó la variable
temporal, quitarla:

```powershell
Remove-Item Env:EVENT_SEARCH_MODE
```

## Limitaciones

- Datos ficticios y operaciones de solo consulta.
- Búsqueda de clases por una fecha, sin rangos.
- Reservas próximas confirmadas, sin filtros adicionales desde el modelo.
- Solo search_events utiliza MCP.
- Sin pagos ni autenticación de clientes.
- Cambiar EN/ES no traduce mensajes anteriores.
- Ante preguntas fuera de alcance, el agente tiene instrucciones para aclarar
  la limitación y sugerir una consulta soportada.
