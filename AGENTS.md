# Instrucciones para PokéHabitat

## Idioma y alcance

- Escribe la comunicación, la documentación y el texto de interfaz en español. Usa identificadores de código en inglés.
- Mantén el hábitat como una experiencia pasiva. Las evoluciones son voluntarias. Quedan fuera los sistemas de cuidado, progresión obligatoria, economía, misiones, autenticación y multijugador.

## Flujo de trabajo

1. Inspecciona el repositorio en modo de solo lectura.
2. Explica el cambio, presenta el plan, enumera los archivos afectados y muestra el diff propuesto.
3. Espera autorización explícita antes de escribir archivos, instalar dependencias o ejecutar comandos que modifiquen el proyecto.
4. Aplica cambios pequeños y limita las ediciones al alcance aprobado.
5. Ejecuta las comprobaciones pertinentes y presenta el diff final, los cambios documentados y los errores, limitaciones o riesgos pendientes.

## Arquitectura y calidad

- Mantén el dominio en TypeScript puro. Coloca las reglas en dominio y los casos de uso y sus puertos en aplicación.
- Usa adaptadores para VS Code, PokéAPI y almacenamiento. Mantén Vue, Pinia y Phaser en presentación.
- Conserva TypeScript estricto, evita `any` injustificado y documenta con TSDoc los contratos y comportamientos relevantes.
- Cubre las reglas, la validación de mensajes y la persistencia con pruebas deterministas. Comprueba la compatibilidad de dependencias y conserva el lockfile.
- Valida mensajes en ambos extremos y restringe los recursos de la Webview con una CSP. Excluye secretos y credenciales.
- Suspende la escena cuando el panel se oculte. Libera suscripciones, temporizadores, audio y recursos gráficos al cerrar.

## Recursos de terceros

- Registra procedencia y permisos de uso de imágenes y audio. Excluye del repositorio y del VSIX los recursos protegidos sin autorización.
- Usa recursos originales o autorizados para las pruebas visuales y consulta la política de uso de PokéAPI antes de integrarla.
