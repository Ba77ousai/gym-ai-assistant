# Guía breve de demostración

## Preparación

Desde la raíz del proyecto, iniciar el backend:

```powershell
npm.cmd run start:local
```

En otra terminal, iniciar la interfaz:

```powershell
npm.cmd run dev:frontend
```

Abrir http://localhost:5173.

Si reaparece el bloqueo obsoleto de Vite ya diagnosticado, usar:

```powershell
npm.cmd run dev:frontend -- --bypass-lock
```

Comprobar la fecha del servidor, la fecha base de los datos y la zona horaria.
Los eventos se generan al iniciar el backend. Reiniciarlo si la fecha base
quedó desactualizada.

Las consultas usan saldo de OpenAI. El reinicio de conversación no llama
al modelo. No mostrar la clave ni el contenido de .env durante la demo.

## Recorrido de 2–3 minutos

### 1. Presentación

“Este asistente consulta datos ficticios de un gimnasio. El modelo interpreta
la pregunta y redacta la respuesta; las herramientas del backend consultan
los datos y calculan cupos y posiciones. No permite modificar reservas.”

### 2. Disponibilidad

Enviar:

> ¿Qué clases tienen lugares disponibles mañana?

Con los datos actuales, debe devolver Strength Training de 18:00 a 19:00,
hora de Asunción, con dos lugares disponibles.

Abrir Herramientas utilizadas y mostrar search_events, sus argumentos
y el resultado resumido.

### 3. Aclaración y continuidad

Enviar:

> ¿Cuáles son las próximas reservas de Emma Wilson?

Debe pedir elegir entre dos clientes con ese nombre.

Responder:

> Me refiero al cliente customer-001.

Debe devolver su reserva de Strength Training. Explicar que la sesión
conserva el contexto y que el modelo no elige un cliente arbitrariamente.

### 4. Lista de espera

Enviar:

> Mostrame las personas y sus posiciones en la lista de espera de event-002.

Debe mostrar dos entradas, con customer-001 y customer-002 en las
posiciones 1 y 2. La herramienta devuelve identificadores, no nombres.

### 5. Reinicio y cierre

Pulsar Nueva conversación y comprobar que se limpien los mensajes.

“El backend valida los argumentos y limita el uso del modelo. Los datos,
las sesiones y los contadores tienen un alcance de demostración; no es
un sistema de gestión de reservas en producción.”

## Mostrar MCP como alternativa

Detener el backend. En su terminal, ejecutar:

```powershell
$env:EVENT_SEARCH_MODE = 'mcp'
npm.cmd run start:local
```

Confirmar Event search mode: mcp en el registro de inicio.
Repetir la pregunta de disponibilidad.

“La interfaz y el modelo conservan el mismo contrato. En este modo,
el backend consulta search_events mediante un servidor MCP local por stdio,
reutilizando las reglas de negocio. Las herramientas de reservas y
listas de espera siguen ejecutándose directamente.”

El panel muestra la herramienta utilizada; el modo de transporte se confirma
en la configuración y el registro del backend.

Al terminar, detener ambos servidores con Ctrl+C. Si se utilizó la variable
temporal, quitarla en la terminal del backend:

```powershell
Remove-Item Env:EVENT_SEARCH_MODE
```

## Casos adicionales ya comprobados

- Dos clases mañana a las 18:00: el asistente pide aclarar cuál consultar.
- Olivia Bennett: cliente encontrado, sin reservas próximas confirmadas.
- event-999: evento no encontrado.
- Referencia temporal y formulario visibles en escritorio y ancho móvil.

## Limitaciones

- Respuestas mostradas como texto plano; pueden verse marcadores Markdown.
- Consulta de eventos por una fecha, sin rangos.
- Reservas próximas confirmadas, sin filtros adicionales desde el modelo.
- Solo search_events utiliza MCP.
- Sin creación o cancelación de reservas, pagos ni autenticación de clientes.
- Sin despliegue público todavía.
