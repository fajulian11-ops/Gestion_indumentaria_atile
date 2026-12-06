import { ArgumentsHost, BadRequestException, Catch, HttpException, Logger } from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";

/**
 * Los errores esperados (HttpException) salen tal cual, con su mensaje en español.
 * Cualquier otro (base de datos, un bug) se registra en el servidor y al cliente le llega un mensaje genérico,
 * sin stack ni detalles internos.
 */
@Catch()
export class FiltroErroresGlobal extends BaseExceptionFilter {
  private readonly log = new Logger("Errores");
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    // Nest convierte el JSON mal formado en un 400 con el texto del parser (en inglés): se responde en español.
    if (error instanceof BadRequestException && /JSON/.test(error.message) && !res.headersSent) {
      return res.status(400).json({ statusCode: 400, message: "Los datos enviados no son válidos." });
    }
    if (error instanceof HttpException) return super.catch(error, host);
    // Errores del lector del cuerpo (JSON mal formado, demasiado grande): son del cliente, se explican sin detalles.
    const e = error as { status?: unknown; expose?: unknown; type?: unknown };
    if (typeof e?.status === "number" && e.status >= 400 && e.status < 500 && e.expose === true) {
      if (res.headersSent) return;
      const message = e.status === 413 ? "Los datos enviados son demasiado grandes." : "Los datos enviados no son válidos.";
      return res.status(e.status).json({ statusCode: e.status, message });
    }
    this.log.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
    if (res.headersSent) return;
    res.status(500).json({ statusCode: 500, message: "Ocurrió un error en el servidor. Probá de nuevo en un momento." });
  }
}
