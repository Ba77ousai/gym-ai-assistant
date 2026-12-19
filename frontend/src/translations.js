// Defines the initial interface language.
export const defaultLanguage = 'en';

// Stores interface labels and suggested questions in English and Spanish.
export const translations = {
  en: {
    aboutPage: {
      description: 'What this project demonstrates and how to explore it.',
      explore: 'Try the assistant',
      source: 'View source on GitHub',
      newTab: 'Opens in a new tab',
      sections: [
        {
          id: 'project',
          title: 'The project',
          body: 'A demo gym CRM with an AI assistant, built with React, Vite, Node.js, Express, and OpenAI. Browse fictional records or ask the assistant questions in English or Spanish.'
        },
        {
          id: 'tools',
          title: 'Function Calling and MCP',
          body: 'The model interprets questions and uses Function Calling to request backend tools. Class searches can also run through a local MCP server. The backend validates arguments and applies business rules to calculate availability and waitlist positions.'
        },
        {
          id: 'scope',
          title: 'What you can do',
          body: 'Explore class schedules and availability, upcoming confirmed customer bookings, and waitlists. All data is fictional and read-only: you cannot add or edit records, create or cancel bookings, or make payments. Membership fees and general gym opening hours are outside this demo’s scope.'
        }
      ]
    },
    waitlistsPage: {
      description: 'People waiting for a place in each class.',
      selectClass: 'Select a class',
      placeholder: 'Choose a class…',
      selectHint: 'Select a class to view its waitlist.',
      noClasses: 'No classes are available.',
      entries: 'Waitlist',
      loading: 'Loading waitlist…',
      empty: 'No people are waiting for this class.',
      total: 'People waiting',
      position: 'Position',
      customerName: 'Name',
      nameUnavailable: 'Name unavailable',
      customerId: 'Customer ID',
      retry: 'Try again'
    },
    customersPage: {
      description: 'Customers and upcoming confirmed bookings.',
      search: 'Search customers',
      searchPlaceholder: 'Name or customer ID…',
      name: 'Name',
      id: 'Customer ID',
      action: 'Details',
      viewBookings: 'View bookings',
      loading: 'Loading customers…',
      empty: 'No customers match this search.',
      retry: 'Try again',
      total: 'Customers shown',
      selectCustomer: 'Select a customer to view their bookings.',
      bookings: 'Upcoming bookings',
      bookingsScope: 'Only upcoming confirmed bookings are shown.',
      loadingBookings: 'Loading bookings…',
      noBookings: 'No upcoming confirmed bookings.',
      confirmed: 'Confirmed',
      bookingId: 'Booking ID'
    },
    eventsPage: {
      description: 'Class schedules and availability.',
      search: 'Search classes',
      searchPlaceholder: 'Search by class name…',
      date: 'Date',
      allDates: 'All dates',
      className: 'Class',
      schedule: 'Schedule',
      capacity: 'Capacity',
      available: 'Available',
      full: 'Full',
      loading: 'Loading classes…',
      empty: 'No classes match these filters.',
      retry: 'Try again',
      total: 'Classes shown'
    },
    toolNames: {
      search_events: 'Search classes',
      get_upcoming_bookings_by_name: 'Find bookings by customer name',
      get_upcoming_bookings_by_id: 'Find bookings by customer ID',
      get_waitlist_by_schedule: 'Find waitlist by schedule',
      get_waitlist_by_event_id: 'Find waitlist by event ID'
    },
    toolStatuses: {
      success: 'Completed',
      found: 'Found',
      ambiguous: 'Clarification needed',
      not_found: 'No match'
    },
    toolFields: {
      name: 'Name',
      date: 'Date',
      time: 'Time',
      availableOnly: 'Available spots only',
      customerId: 'Customer ID',
      eventId: 'Event ID'
    },
    toolCounts: {
      eventCount: 'Classes',
      bookingCount: 'Bookings',
      candidateCount: 'Matches',
      waitlistCount: 'People waiting'
    },
    noArguments: 'No arguments',
    notSpecified: 'Not specified',
    yes: 'Yes',
    no: 'No',
    errors: {
      events_load_failed: 'Could not load classes. Please try again.',
      invalid_events: 'The server returned invalid class data.',
      invalid_event_id: 'The event ID is invalid.',
      event_not_found: 'The selected class was not found.',
      waitlist_load_failed: 'Could not load the waitlist. Please try again.',
      invalid_waitlist: 'The server returned invalid waitlist data.',
      customers_load_failed: 'Could not load customers. Please try again.',
      invalid_customers: 'The server returned invalid customer data.',
      invalid_customer_id: 'The customer ID is invalid.',
      customer_not_found: 'The selected customer was not found.',
      bookings_load_failed: 'Could not load bookings. Please try again.',
      invalid_bookings: 'The server returned invalid booking data.',
      invalid_message: 'Enter a message between 1 and 1000 characters.',
      conversation_conflict: 'The conversation changed or already has a request in progress.',
      message_too_large: 'The message exceeds the allowed size.',
      processing_limit: 'The request reached a processing limit.',
      rate_limit: 'You reached the request limit. Please wait before trying again.',
      service_busy: 'The service is temporarily busy. Please try again later.',
      request_failed: 'The assistant could not complete your request.',
      invalid_response: 'The server returned an invalid response.',
      chat_connection_failed: 'Could not connect to the server. Check that it is running.',
      reset_connection_failed: 'Could not connect to the server to reset the conversation.',
      reset_failed: 'Could not reset the conversation. Please try again.',
      context_load_failed: 'Could not load the server time reference.',
      invalid_context: 'The server returned an invalid time reference.'
    },
    locale: 'en-US',
    navigation: {
      dashboard: 'Dashboard',
      customers: 'Customers',
      events: 'Events',
      waitlists: 'Waitlists',
      about: 'About this demo'
    },
    workspace: 'Workspace',
    language: 'Interface language',
    openMenu: 'Open navigation',
    closeMenu: 'Close navigation',
    readOnly: 'Demo · Read only',
    dashboardTitle: 'Your gym assistant',
    dashboardDescription: 'Explore classes, bookings, and waitlists.',
    demoNotice: 'Fictional data · Read-only queries',
    temporalContext: 'Time reference',
    serverDate: 'Server date',
    baseDate: 'Data generated',
    timeZone: 'Time zone',
    relativeDates:
      '“Today” and “tomorrow” use the server date when each question is sent.',
    loadingContext: 'Loading time reference…',
    conversation: 'Conversation',
    newConversation: 'New conversation',
    resetting: 'Resetting conversation…',
    emptyConversation: 'Ask a question or choose one of the examples.',
    user: 'You',
    assistant: 'Assistant',
    messages: 'Conversation messages',
    toolsUsed: 'Tools used',
    arguments: 'Arguments',
    resultSummary: 'Result summary',
    pending: 'Asking the assistant…',
    requestReference: 'Reference',
    messageLabel: 'Your question',
    messagePlaceholder: 'Type your question…',
    send: 'Send',
    sending: 'Sending…',
    examples: 'Suggested questions',
    suggestions: [
      {
        label: 'Available classes',
        message: 'Which classes have available spots tomorrow?'
      },
      {
        label: 'Customer bookings',
        message: 'What are James Parker’s upcoming bookings?'
      },
      {
        label: 'Waitlist',
        message: 'How many people are waiting for tomorrow’s 18:00 class?'
      }
    ]
  },
  es: {
    aboutPage: {
      description: 'Qué demuestra este proyecto y cómo explorarlo.',
      explore: 'Probar el asistente',
      source: 'Ver código en GitHub',
      newTab: 'Se abre en una pestaña nueva',
      sections: [
        {
          id: 'project',
          title: 'El proyecto',
          body: 'Una demo de un CRM de gimnasio con un asistente de IA, construido con React, Vite, Node.js, Express y OpenAI. Podés explorar datos ficticios o hacerle preguntas al asistente en español o inglés.'
        },
        {
          id: 'tools',
          title: 'Function Calling y MCP',
          body: 'El modelo interpreta preguntas y utiliza Function Calling para solicitar herramientas del backend. La búsqueda de clases también puede ejecutarse mediante un servidor MCP local. El backend valida los argumentos y aplica las reglas de negocio para calcular disponibilidad y posiciones de espera.'
        },
        {
          id: 'scope',
          title: 'Qué podés hacer',
          body: 'Consultar horarios y disponibilidad de clases, próximas reservas confirmadas de clientes y listas de espera. Todos los datos son ficticios y de solo consulta: no podés agregar ni editar registros, crear o cancelar reservas, ni realizar pagos. Las mensualidades y el horario general del gimnasio quedan fuera del alcance de esta demo.'
        }
      ]
    },
    waitlistsPage: {
      description: 'Personas que esperan un lugar en cada clase.',
      selectClass: 'Seleccionar una clase',
      placeholder: 'Elegí una clase…',
      selectHint: 'Seleccioná una clase para consultar su lista de espera.',
      noClasses: 'No hay clases disponibles.',
      entries: 'Lista de espera',
      loading: 'Cargando lista de espera…',
      empty: 'No hay personas en espera para esta clase.',
      total: 'Personas en espera',
      position: 'Posición',
      customerName: 'Nombre',
      nameUnavailable: 'Nombre no disponible',
      customerId: 'ID de cliente',
      retry: 'Reintentar'
    },
    customersPage: {
      description: 'Clientes y próximas reservas confirmadas.',
      search: 'Buscar clientes',
      searchPlaceholder: 'Nombre o ID de cliente…',
      name: 'Nombre',
      id: 'ID de cliente',
      action: 'Detalles',
      viewBookings: 'Ver reservas',
      loading: 'Cargando clientes…',
      empty: 'No hay clientes que coincidan con esta búsqueda.',
      retry: 'Reintentar',
      total: 'Clientes mostrados',
      selectCustomer: 'Seleccioná un cliente para consultar sus reservas.',
      bookings: 'Próximas reservas',
      bookingsScope: 'Solo se muestran próximas reservas confirmadas.',
      loadingBookings: 'Cargando reservas…',
      noBookings: 'No tiene próximas reservas confirmadas.',
      confirmed: 'Confirmada',
      bookingId: 'ID de reserva'
    },
    eventsPage: {
      description: 'Horarios y disponibilidad de clases.',
      search: 'Buscar clases',
      searchPlaceholder: 'Buscar por nombre de clase…',
      date: 'Fecha',
      allDates: 'Todas las fechas',
      className: 'Clase',
      schedule: 'Horario',
      capacity: 'Capacidad',
      available: 'Disponibles',
      full: 'Completa',
      loading: 'Cargando clases…',
      empty: 'No hay clases que coincidan con estos filtros.',
      retry: 'Reintentar',
      total: 'Clases mostradas'
    },
    toolNames: {
      search_events: 'Buscar clases',
      get_upcoming_bookings_by_name: 'Buscar reservas por nombre',
      get_upcoming_bookings_by_id: 'Buscar reservas por ID de cliente',
      get_waitlist_by_schedule: 'Consultar espera por horario',
      get_waitlist_by_event_id: 'Consultar espera por ID de evento'
    },
    toolStatuses: {
      success: 'Completado',
      found: 'Encontrado',
      ambiguous: 'Requiere aclaración',
      not_found: 'Sin coincidencias'
    },
    toolFields: {
      name: 'Nombre',
      date: 'Fecha',
      time: 'Hora',
      availableOnly: 'Solo lugares disponibles',
      customerId: 'ID de cliente',
      eventId: 'ID de evento'
    },
    toolCounts: {
      eventCount: 'Clases',
      bookingCount: 'Reservas',
      candidateCount: 'Coincidencias',
      waitlistCount: 'Personas en espera'
    },
    noArguments: 'Sin argumentos',
    notSpecified: 'Sin especificar',
    yes: 'Sí',
    no: 'No',
    errors: {
      events_load_failed: 'No se pudieron cargar las clases. Intentá nuevamente.',
      invalid_events: 'El servidor devolvió datos de clases inválidos.',
      invalid_event_id: 'El ID del evento no es válido.',
      event_not_found: 'No se encontró la clase seleccionada.',
      waitlist_load_failed: 'No se pudo cargar la lista de espera. Intentá nuevamente.',
      invalid_waitlist: 'El servidor devolvió datos de espera inválidos.',
      customers_load_failed: 'No se pudieron cargar los clientes. Intentá nuevamente.',
      invalid_customers: 'El servidor devolvió datos de clientes inválidos.',
      invalid_customer_id: 'El ID del cliente no es válido.',
      customer_not_found: 'No se encontró el cliente seleccionado.',
      bookings_load_failed: 'No se pudieron cargar las reservas. Intentá nuevamente.',
      invalid_bookings: 'El servidor devolvió datos de reservas inválidos.',
      invalid_message: 'Escribí un mensaje de entre 1 y 1000 caracteres.',
      conversation_conflict: 'La conversación cambió o ya tiene una consulta en curso.',
      message_too_large: 'El mensaje supera el tamaño permitido.',
      processing_limit: 'La consulta alcanzó un límite de procesamiento.',
      rate_limit: 'Alcanzaste el límite de consultas. Esperá antes de volver a intentar.',
      service_busy: 'El servicio está temporalmente ocupado. Intentá más tarde.',
      request_failed: 'El asistente no pudo completar la consulta.',
      invalid_response: 'El servidor devolvió una respuesta inválida.',
      chat_connection_failed: 'No se pudo conectar con el servidor. Comprobá que esté iniciado.',
      reset_connection_failed: 'No se pudo conectar con el servidor para reiniciar la conversación.',
      reset_failed: 'No se pudo reiniciar la conversación. Intentá nuevamente.',
      context_load_failed: 'No se pudo cargar la referencia temporal del servidor.',
      invalid_context: 'El servidor devolvió una referencia temporal inválida.'
    },
    locale: 'es-PY',
    navigation: {
      dashboard: 'Dashboard',
      customers: 'Clientes',
      events: 'Clases',
      waitlists: 'Listas de espera',
      about: 'Acerca de esta demo'
    },
    workspace: 'Espacio de trabajo',
    language: 'Idioma de la interfaz',
    openMenu: 'Abrir navegación',
    closeMenu: 'Cerrar navegación',
    readOnly: 'Demo · Solo lectura',
    dashboardTitle: 'Tu asistente del gimnasio',
    dashboardDescription: 'Consultá clases, reservas y listas de espera.',
    demoNotice: 'Datos ficticios · Solo consultas',
    temporalContext: 'Referencia temporal',
    serverDate: 'Fecha del servidor',
    baseDate: 'Datos generados',
    timeZone: 'Zona horaria',
    relativeDates:
      '“Hoy” y “mañana” usan la fecha del servidor al enviar cada consulta.',
    loadingContext: 'Cargando referencia temporal…',
    conversation: 'Conversación',
    newConversation: 'Nueva conversación',
    resetting: 'Reiniciando conversación…',
    emptyConversation: 'Escribí una consulta o elegí uno de los ejemplos.',
    user: 'Vos',
    assistant: 'Asistente',
    messages: 'Mensajes de la conversación',
    toolsUsed: 'Herramientas utilizadas',
    arguments: 'Argumentos',
    resultSummary: 'Resultado resumido',
    pending: 'Consultando al asistente…',
    requestReference: 'Referencia',
    messageLabel: 'Tu consulta',
    messagePlaceholder: 'Escribí tu consulta…',
    send: 'Enviar',
    sending: 'Enviando…',
    examples: 'Preguntas sugeridas',
    suggestions: [
      {
        label: 'Clases disponibles',
        message: '¿Qué clases tienen lugares disponibles mañana?'
      },
      {
        label: 'Reservas de un cliente',
        message: '¿Cuáles son las próximas reservas de James Parker?'
      },
      {
        label: 'Lista de espera',
        message: '¿Cuántas personas están en espera para la clase de mañana a las 18:00?'
      }
    ]
  }
};
