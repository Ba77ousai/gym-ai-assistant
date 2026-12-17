// Creates a handler that returns current and fixture dates in the demo time zone.
export function createDemoContextHandler({
  demo,
  getInstant = () => Temporal.Now.instant()
}) {
  // Sends public temporal context without caching or calling the model.
  function handleDemoContext(request, response) {
    const currentDate = getInstant()
      .toZonedDateTimeISO(demo.timeZone)
      .toPlainDate()
      .toString();

    response.set('Cache-Control', 'no-store');
    response.json({
      currentDate,
      baseDate: demo.baseDate,
      timeZone: demo.timeZone
    });
  }

  return handleDemoContext;
}
