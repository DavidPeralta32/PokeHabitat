# PokéHabitat

PokéHabitat es un proyecto de extensión para Visual Studio Code que propone un pequeño hábitat Pokémon personalizable. Sus habitantes se moverán por su cuenta y las interacciones serán opcionales.

## Estado del proyecto

Abre la sección **PokéHabitat** del Explorador de VS Code para ver a tus habitantes mientras editas. Usa el botón **Abrir hábitat** del encabezado para gestionar el hábitat en una pestaña.

El bosque permite seleccionar al habitante y evolucionarlo de Charmander a Charmeleon y luego a Charizard. El menú ofrece las evoluciones directas de cada especie. La línea de Charmander está disponible sin conexión. Para otras especies, abre su menú y selecciona «Consultar evoluciones». Puedes escoger entre las ramas disponibles, sin niveles, objetos ni intercambio obligatorios. Los destinos consultados se guardan en una caché local acotada. Cada cambio confirmado se guarda en el estado local de la extensión y se recupera al volver a abrir el panel o reiniciar VS Code.

El prototipo distingue las etapas con tres variantes del habitante original. La representación visual de los Pokémon depende de recursos autorizados. Las transiciones usan un destello y partículas, con cambio inmediato si el sistema prefiere movimiento reducido.

La Pokédex se abre debajo del bosque y busca por nombre canónico o número. Muestra tipos, altura y peso. Las fichas consultadas se guardan en una caché local con un máximo de 48 entradas y se pueden consultar desde la caché si no hay conexión. Desde una ficha puedes añadir ese Pokémon al bosque. Se guardan hasta ocho habitantes, incluidos los de la misma especie, y puedes seleccionarlos o retirarlos por separado. Una partida anterior conserva la evolución de su habitante inicial al incorporar la lista. Puedes poner apodos y ajustar el tamaño y la velocidad de cada habitante. El selector de escenario alterna entre bosque y pradera. Estas preferencias se conservan al volver a abrir VS Code.

## Shiny, sprites y gritos

Activa **Variante Shiny** en la personalización del habitante. El cambio se guarda junto con el apodo, tamaño y velocidad. Si no hay un sprite para la variante, se usa la figura provisional con su paleta correspondiente.

En **Sprites y gritos** puedes importar archivos locales para la especie seleccionada:

- **Sprite**. PNG de 192 × 48 píxeles con cuatro fotogramas de 48 × 48 en una fila, de hasta 96 KiB. La importación se asigna a la variante normal o Shiny activa.
- **Grito**. WAV de hasta 2 MiB, compartido por ambas variantes. Solo suena al pulsar **Reproducir grito**.

Importa únicamente recursos para los que tengas autorización. Se guardan en el almacenamiento local de la extensión, fuera del proyecto y del VSIX. La escena comparte cada textura animada entre los habitantes que la usan y la libera cuando deja de necesitarse.

## Desarrollo

- Usa Node.js 22.13 o superior dentro de la rama 22, npm y Git.
- Usa VS Code de escritorio 1.150.0 o una versión posterior compatible con el manifiesto.
- En un clon limpio, `npm ci` instala las dependencias a partir del lockfile.
- Pulsa F5 para iniciar el Host de desarrollo de extensiones. Ejecuta `PokéHabitat: Abrir hábitat` en la paleta de comandos. Usa `npm run compile` para compilar y `npm test` para ejecutar las pruebas unitarias.

## Arquitectura

El Extension Host valida y guarda cada evolución antes de confirmarla a la Webview. Vue y Pinia gestionan la interfaz, y Phaser dibuja el bosque y anima la transición. El bosque funciona sin red ni base de datos externa. El Extension Host consulta PokéAPI cuando se solicita una ficha de la Pokédex.

## Recursos y marcas

PokéAPI publica datos y referencias a recursos. Los derechos sobre imágenes, audio, personajes y marcas se revisan por separado. El repositorio y el paquete VSIX excluirán los recursos protegidos sin autorización. El proyecto es independiente de los titulares de Pokémon.

Consulta la [política de uso de PokéAPI](https://pokeapi.co/v2/#fair-use-policy), el [aviso del repositorio de sprites](https://github.com/PokeAPI/sprites/blob/master/LICENCE.txt) y la [información legal de Pokémon](https://www.pokemon.com/us/legal/).
