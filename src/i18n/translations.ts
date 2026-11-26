export type Lang = "en" | "es";

const dict: Record<string, { en: string; es: string }> = {
  // Navigation
  nav_home: { en: "Home", es: "Inicio" },
  sidebar_devices: { en: "My Devices", es: "Mis Dispositivos" },
  sidebar_connected_devices: { en: "Connected Devices", es: "Conectados" },
  sidebar_all_devices: { en: "All Compatible", es: "Compatibles" },
  sidebar_none_connected: {
    en: "No supported devices plugged in",
    es: "Sin periféricos conectados",
  },
  sidebar_system: { en: "Application", es: "Aplicación" },
  nav_lighting: { en: "Lighting", es: "Iluminación" },
  nav_perkey: { en: "Per-Key RGB", es: "LEDs Individuales" },
  nav_tft: { en: "TFT Screen", es: "Pantalla TFT" },
  nav_macros: { en: "Macros", es: "Macros" },
  nav_device: { en: "USB & 2.4G Fix", es: "USB y Fix 2.4G" },
  nav_theme: { en: "Appearance", es: "Apariencia" },
  nav_settings: { en: "Settings & Credits", es: "Ajustes y Créditos" },
  nav_logs: { en: "Event Logs", es: "Registros" },

  // Home Device Hub
  home_title: { en: "Device Hub", es: "Centro de Dispositivos" },
  home_subtitle: {
    en: "Detected peripherals powered by native Linux Rust drivers in PeripheralsForAll.",
    es: "Periféricos detectados con drivers nativos de Linux en Rust dentro de PeripheralsForAll.",
  },
  home_detected_badge: { en: "connected", es: "conectados" },
  home_rescan: { en: "Rescan All Devices", es: "Reescanear Dispositivos" },
  home_filter_connected: { en: "Connected Only", es: "Solo Conectados" },
  home_filter_all: { en: "All Compatible", es: "Todos los Compatibles" },
  home_section_devices: { en: "Supported Devices", es: "Dispositivos Soportados" },
  home_section_connected: { en: "Connected Peripherals", es: "Periféricos Conectados" },
  home_section_all: { en: "All Compatible Peripherals", es: "Todos los Periféricos Compatibles" },
  home_view_catalog_link: { en: "View all compatible peripherals", es: "Ver lista de periféricos compatibles" },
  home_empty_title: { en: "No Supported Peripherals Detected", es: "No hay periféricos compatibles conectados" },
  home_empty_desc: {
    en: "Plug in your Ajazz AK820 Pro or Scyrox V8 via USB or wireless dongle and press Rescan, or switch to All Compatible to browse supported devices.",
    es: "Conecta tu Ajazz AK820 Pro o Scyrox V8 por USB o dongle inalámbrico y pulsa Reescanear, o cambia a Todos los Compatibles para ver el catálogo completo.",
  },
  home_catalog_title: { en: "Compatible Peripherals Catalog", es: "Lista de Periféricos Compatibles" },
  home_catalog_desc: {
    en: "Complete list of peripherals supported by native Rust drivers in PeripheralsForAll.",
    es: "Lista completa de periféricos soportados por los drivers nativos en Rust de PeripheralsForAll.",
  },
  catalog_col_device: { en: "Peripheral", es: "Periférico" },
  catalog_col_features: { en: "Capabilities", es: "Funciones" },
  catalog_col_status: { en: "Status", es: "Estado" },
  home_open_device: { en: "Open Controls", es: "Abrir Controles" },
  home_udev_banner_title: {
    en: "Linux HID Permissions Needed for Full Access",
    es: "Permisos HID de Linux Requeridos",
  },
  home_udev_banner_desc: {
    en: "One or more detected devices (such as your Scyrox V8 or 2.4GHz dongle) are currently restricted to root. Install the universal udev rule once to unlock battery reading and wireless controls.",
    es: "Uno o más dispositivos detectados (como tu Scyrox V8 o el dongle 2.4GHz) están restringidos a root. Instala la regla udev universal una sola vez para leer batería y controles sin sudo.",
  },
  home_modular_title: {
    en: "Modular Rust Driver Architecture",
    es: "Arquitectura Modular de Drivers en Rust",
  },
  home_modular_desc: {
    en: "Built for multi-brand Linux peripherals — Ajazz AK820 Pro (SONiX 0x0c45) and Scyrox V8/V6 (CompX 0x3554) live side by side.",
    es: "Diseñado para periféricos multimarca en Linux — Ajazz AK820 Pro (SONiX 0x0c45) y Scyrox V8/V6 (CompX 0x3554) conviven en la misma suite.",
  },

  // Scyrox V8 Mouse
  scyrox_suite_title: { en: "Mouse Driver", es: "Driver de Mouse" },
  scyrox_subtitle: {
    en: "Live battery percentage, cell voltage, 8K polling rate, DPI stages, and PAW3950 sensor tuning on Linux.",
    es: "Nivel de batería en vivo, voltaje de celda, polling rate 8K, etapas DPI y sensor PAW3950 en Linux.",
  },
  scyrox_battery_label: { en: "Battery Level", es: "Nivel de Batería" },
  scyrox_charging: { en: "Charging via USB", es: "Cargando por USB" },
  scyrox_discharging: { en: "On Battery (Wireless)", es: "Con Batería (Inalámbrico)" },
  scyrox_last_poll: { en: "Updated", es: "Actualizado" },
  scyrox_conn_mode: { en: "Connection Mode", es: "Modo de Conexión" },
  scyrox_hid_node: { en: "HID Control Node", es: "Nodo HID de Control" },
  scyrox_mouse_fw: { en: "Mouse Firmware", es: "Firmware Mouse" },
  scyrox_dongle_fw: { en: "Dongle Firmware", es: "Firmware Dongle" },
  scyrox_btn_refresh_bat: { en: "Refresh Battery", es: "Actualizar Batería" },
  scyrox_btn_read_flash: { en: "Read From Mouse", es: "Leer del Mouse" },
  scyrox_refresh_short: { en: "Refresh", es: "Actualizar" },
  scyrox_needs_udev_short: { en: "Needs udev", es: "Falta udev" },
  scyrox_sleeping_short: { en: "Sleeping", es: "En Reposo" },
  scyrox_home_perm_hint: {
    en: "Install udev rule to read battery",
    es: "Instala la regla udev para ver la batería",
  },
  scyrox_wake_hint: {
    en: "Move mouse to wake from sleep",
    es: "Mueve el mouse para despertarlo",
  },
  scyrox_not_connected: {
    en: "Plug in 8K dongle or USB cable",
    es: "Conecta el dongle 8K o el cable USB",
  },
  scyrox_udev_title: {
    en: "Scyrox V8 Detected — Grant HID Access to Read Battery",
    es: "Scyrox V8 Detectado — Otorga Permisos HID para Leer la Batería",
  },
  scyrox_udev_desc: {
    en: "Your SCYROX 8K Dongle (3554:f5f7) was found, but /dev/hidraw* is owned by root. Click below to install universal udev rules (VID 0x0c45 & 0x3554) and unlock battery + settings immediately.",
    es: "Tu SCYROX 8K Dongle (3554:f5f7) fue detectado, pero /dev/hidraw* pertenece a root. Haz clic abajo para instalar las reglas udev universales (VID 0x0c45 y 0x3554) y desbloquear la batería y ajustes al instante.",
  },
  scyrox_sleeping_title: {
    en: "Dongle Connected — Mouse Appears Asleep",
    es: "Dongle Conectado — El Mouse Está en Reposo",
  },
  scyrox_sleeping_desc: {
    en: "Move or click your Scyrox V8 to wake its wireless link, then press Refresh Battery.",
    es: "Mueve o haz clic en tu Scyrox V8 para despertar el enlace inalámbrico y pulsa Actualizar Batería.",
  },
  scyrox_profile: { en: "Onboard Profile", es: "Perfil en Memoria" },
  scyrox_polling_rate: { en: "Polling Rate", es: "Tasa de Sondeo (Polling)" },
  scyrox_dpi_title: { en: "DPI Stages (50 – 26,000)", es: "Etapas DPI (50 – 26,000)" },
  scyrox_dpi_stages_count: { en: "Active Stages", es: "Etapas Activas" },
  scyrox_edit_stage: { en: "Edit Stage", es: "Editar Etapa" },
  scyrox_apply_dpi: { en: "Apply Stage", es: "Aplicar Etapa" },
  scyrox_sensor_title: { en: "PAW3950 Sensor & Power", es: "Sensor PAW3950 y Energía" },
  scyrox_debounce: { en: "Debounce Time", es: "Tiempo Debounce" },
  scyrox_sleep_timeout: { en: "Sleep Timeout", es: "Tiempo de Reposo" },
  scyrox_flash_loaded: {
    en: "Loaded settings from Scyrox flash memory!",
    es: "¡Ajustes leídos desde la memoria del Scyrox!",
  },
  scyrox_setting_saved: {
    en: "Applied to Scyrox mouse!",
    es: "¡Aplicado al mouse Scyrox!",
  },

  // Sidebar / Status
  status_connected: { en: "Connected", es: "Conectado" },
  status_disconnected: { en: "Disconnected", es: "Desconectado" },
  status_usb: { en: "USB Cable", es: "Cable USB" },
  status_dongle: { en: "2.4GHz Dongle", es: "Dongle 2.4GHz" },
  status_dual: { en: "USB + 2.4GHz", es: "USB + 2.4GHz" },
  btn_reconnect: { en: "Reconnect", es: "Reconectar" },
  keepalive_pill_active: { en: "2.4G Keepalive Active", es: "Keepalive 2.4G Activo" },
  keepalive_pill_waiting: { en: "2.4G Keepalive Armed", es: "Keepalive 2.4G En Espera" },
  keepalive_pill_off: { en: "2.4G Keepalive Off", es: "Keepalive 2.4G Apagado" },
  keepalive_pill_perm: { en: "Keepalive Needs udev", es: "Keepalive Sin Permisos" },

  // Lighting
  mode_title: { en: "RGB Lighting Studio", es: "Estudio de Iluminación RGB" },
  mode_subtitle: {
    en: "Choose dynamic animations, fine-tune brightness & speed, and sync directly to your AK820 Pro.",
    es: "Elige animaciones dinámicas, ajusta brillo y velocidad, y sincroniza directamente con tu AK820 Pro.",
  },
  mode_effects: { en: "Lighting Effect", es: "Efecto de Iluminación" },
  mode_color_section: { en: "Color & Spectrum", es: "Color y Espectro" },
  mode_rainbow: { en: "Rainbow Multicolor", es: "Modo Arcoíris Multicolor" },
  mode_rainbow_desc: {
    en: "Cycle through full RGB spectrum instead of a fixed tint",
    es: "Recorre todo el espectro RGB en lugar de un color fijo",
  },
  mode_static_color: { en: "Accent Color", es: "Color Fijo" },
  mode_brightness: { en: "Brightness", es: "Brillo" },
  mode_speed: { en: "Animation Speed", es: "Velocidad" },
  mode_direction: { en: "Animation Direction", es: "Dirección de Animación" },
  mode_sleep_time: { en: "Auto-Sleep Delay", es: "Suspensión Automática" },
  btn_apply_lighting: { en: "Apply & Save to Keyboard", es: "Aplicar y Guardar" },
  btn_turn_on_leds: { en: "Rainbow On", es: "Encender Arcoíris" },
  btn_turn_off_leds: { en: "LEDs Off", es: "Apagar LEDs" },
  mode_applied_success: {
    en: "Lighting applied and saved to keyboard!",
    es: "¡Iluminación aplicada y guardada en el teclado!",
  },
  dir_left: { en: "Left", es: "Izquierda" },
  dir_up: { en: "Up", es: "Arriba" },
  dir_down: { en: "Down", es: "Abajo" },
  dir_right: { en: "Right", es: "Derecha" },
  sleep_none: { en: "Never", es: "Nunca" },
  sleep_1m: { en: "1 min", es: "1 min" },
  sleep_5m: { en: "5 min", es: "5 min" },
  sleep_30m: { en: "30 min", es: "30 min" },

  // Lighting Mode names
  lm_off: { en: "Off", es: "Apagado" },
  lm_static: { en: "Static", es: "Estático" },
  lm_single_on: { en: "Single On", es: "Encendido Simple" },
  lm_single_off: { en: "Single Off", es: "Apagado Simple" },
  lm_glittering: { en: "Glittering", es: "Destellos" },
  lm_falling: { en: "Falling", es: "Caída" },
  lm_colourful: { en: "Colourful", es: "Colorido" },
  lm_breath: { en: "Breathing", es: "Respiración" },
  lm_spectrum: { en: "Spectrum", es: "Espectro" },
  lm_outward: { en: "Outward", es: "Expansión" },
  lm_scrolling: { en: "Scrolling", es: "Desplazamiento" },
  lm_rolling: { en: "Rolling", es: "Rodante" },
  lm_rotating: { en: "Rotating", es: "Giratorio" },
  lm_explode: { en: "Explode", es: "Explosión" },
  lm_launch: { en: "Launch", es: "Lanzamiento" },
  lm_ripples: { en: "Ripples", es: "Ondas" },
  lm_flowing: { en: "Flowing", es: "Fluido" },
  lm_pulsating: { en: "Pulsating", es: "Pulsante" },
  lm_tilt: { en: "Tilt", es: "Inclinación" },
  lm_shuttle: { en: "Shuttle", es: "Lanzadera" },

  // Per-Key RGB
  leds_title: { en: "Per-Key RGB Matrix Painter", es: "Editor de LEDs Individuales" },
  leds_subtitle: {
    en: "Click or drag across keys to paint individual colors. Right-click any key to sample its color.",
    es: "Haz clic o arrastra sobre las teclas para pintar colores individuales. Clic derecho para copiar un color.",
  },
  leds_brush: { en: "Brush", es: "Pincel" },
  leds_eraser: { en: "Eraser", es: "Borrador" },
  leds_eyedropper: { en: "Picker", es: "Cuentagotas" },
  leds_quick_fill: { en: "Quick Groups", es: "Grupos Rápidos" },
  leds_btn_wasd: { en: "WASD", es: "WASD" },
  leds_btn_arrows: { en: "Arrows", es: "Flechas" },
  leds_btn_frow: { en: "F1–F12", es: "F1–F12" },
  leds_btn_all: { en: "Fill All", es: "Pintar Todo" },
  leds_btn_off: { en: "Clear All", es: "Apagar Todo" },
  leds_presets: { en: "Color Themes", es: "Paletas Rápidas" },
  btn_apply_individual_leds: { en: "Upload Per-Key Matrix", es: "Aplicar Matriz al Teclado" },
  leds_success: {
    en: "Per-key RGB matrix uploaded to keyboard!",
    es: "¡Matriz de LEDs individuales aplicada al teclado!",
  },

  // TFT Screen
  tft_title: { en: "TFT Display & RTC Clock", es: "Pantalla TFT y Reloj RTC" },
  tft_subtitle: {
    en: "Upload custom PNG, JPG, WebP or animated GIF artwork (128×128 RGB565) and sync the onboard clock.",
    es: "Sube imágenes PNG, JPG, WebP o GIFs animados (128×128 RGB565) y sincroniza el reloj interno.",
  },
  tft_clock_title: { en: "RTC Clock Sync", es: "Sincronización de Reloj RTC" },
  tft_clock_desc: {
    en: "Writes your Linux local time directly to the keyboard's real-time clock.",
    es: "Envía la hora local de tu sistema directamente al reloj del teclado.",
  },
  btn_sync_clock: { en: "Sync Clock Now", es: "Sincronizar Reloj" },
  tft_clock_success: {
    en: "Keyboard RTC clock synchronized!",
    es: "¡Reloj RTC sincronizado con éxito!",
  },
  tft_auto_sync_startup: {
    en: "Auto-sync clock on startup",
    es: "Sincronizar hora al iniciar",
  },
  tft_pc_time_label: { en: "PC Local Date & Time", es: "Fecha y Hora del Sistema" },
  tft_clock_switch_note: {
    en: "Updating the clock also switches the TFT display back to the clock face.",
    es: "Actualizar el reloj también cambia la pantalla TFT a la vista de reloj.",
  },
  tft_custom_clock_title: { en: "Set Custom Date & Time", es: "Cambiar Fecha y Hora Manual" },
  tft_btn_now: { en: "Now", es: "Ahora" },
  tft_date_label: { en: "Date", es: "Fecha" },
  tft_time_label: { en: "Time (24h)", es: "Hora (24h)" },
  tft_btn_apply_custom_clock: { en: "Apply Custom Date & Time", es: "Aplicar Fecha y Hora" },
  tft_fit_mode: { en: "Fit Mode", es: "Ajuste de Imagen" },
  tft_fit_crop: { en: "Fill / Crop", es: "Recortar" },
  tft_fit_contain: { en: "Fit Bars", es: "Ajustar" },
  tft_fit_stretch: { en: "Stretch", es: "Estirar" },
  tft_rotation: { en: "Rotation", es: "Rotación" },
  tft_img_brightness: { en: "Screen Brightness", es: "Brillo de Imagen" },
  tft_gif_speed: { en: "GIF Speed", es: "Velocidad GIF" },
  tft_btn_blank_screen: { en: "Blank Black", es: "Pantalla Negra" },
  tft_clear_black_hint: {
    en: "Flash a solid pure-black image to Slot 1 to dim/blank the custom screen.",
    es: "Sube un cuadro negro sólido a la Ranura 1 para dejar la pantalla en negro.",
  },
  tft_cleared_success: {
    en: "TFT custom slot cleared to solid black!",
    es: "¡Pantalla personalizada limpiada a negro sólido!",
  },
  ak_hw_title: { en: "AK820 Pro Hardware & System Controls", es: "Ajustes de Hardware y Sistema AK820 Pro" },
  ak_hw_desc: {
    en: "Configure gaming key locks, Fn layer mode, wireless auto-sleep, and switch debounce response.",
    es: "Configura bloqueos de teclas gamer, comportamiento de la tecla Fn, suspensión y respuesta de teclas.",
  },
  ak_hw_apply: { en: "Apply Hardware Settings", es: "Aplicar Ajustes" },
  ak_hw_block_win: { en: "Lock Windows Key", es: "Bloquear Tecla Win" },
  ak_hw_block_altf4: { en: "Lock Alt+F4", es: "Bloquear Alt+F4" },
  ak_hw_block_alttab: { en: "Lock Alt+Tab", es: "Bloquear Alt+Tab" },
  ak_hw_fn_toggle: { en: "Fn Toggle Mode", es: "Fn en Modo Toggle" },
  ak_hw_response: { en: "Key Debounce Response", es: "Respuesta / Debounce" },
  ak_hw_fastest: { en: "Fastest", es: "Más Rápido" },
  ak_hw_balanced: { en: "Balanced", es: "Equilibrado" },
  ak_hw_safest: { en: "Anti-Chatter", es: "Anti-Rebote" },
  ak_hw_saved: {
    en: "AK820 Pro hardware settings applied!",
    es: "¡Ajustes de hardware aplicados al AK820 Pro!",
  },
  tft_upload_title: { en: "Custom Screen Artwork (128×128)", es: "Imagen / GIF de Pantalla (128×128)" },
  tft_drop_hint: {
    en: "Click Browse or drop a PNG, JPG, WebP, or animated GIF here",
    es: "Haz clic en Examinar o arrastra un PNG, JPG, WebP o GIF animado aquí",
  },
  btn_browse: { en: "Browse Image / GIF...", es: "Examinar Imagen / GIF..." },
  btn_upload_tft: { en: "Flash to TFT Screen", es: "Subir a Pantalla TFT" },
  tft_uploading: { en: "Flashing chunks to SPI memory...", es: "Transfiriendo bloques a la pantalla..." },
  tft_upload_success: {
    en: "Upload complete! Press FN + Del on your keyboard to switch to your animation.",
    es: "¡Subida completada! Presiona FN + Del en el teclado para ver tu imagen o GIF.",
  },
  tft_usb_warn_title: { en: "USB Cable Required for TFT Uploads", es: "Cable USB Requerido para Pantalla TFT" },
  tft_usb_warn_msg: {
    en: "Bulk display transfers require the keyboard connected via USB cable with the switch in USB mode (2.4GHz mode only handles lighting & clock).",
    es: "Las transferencias a la pantalla requieren conexión directa por cable USB (el modo 2.4GHz no soporta carga de imágenes).",
  },
  tft_channel_ok: {
    en: "TFT display channel ready (USB Cable • 0xFF68)",
    es: "Canal de pantalla TFT listo (Cable USB • 0xFF68)",
  },
  tft_guide_title: { en: "Keyboard Shortcut", es: "Atajo en el Teclado" },
  tft_guide_desc: {
    en: "Press FN + Del to toggle between the clock and your custom animation, or hold the rotary knob to open the TFT menu.",
    es: "Pulsa FN + Del para alternar entre el reloj y tu animación, o mantén presionado el Knob para abrir el menú TFT.",
  },
  tft_gallery_title: { en: "Local Artwork Gallery", es: "Galería Local" },
  tft_gallery_note: {
    en: "The AK820 Pro MCU stores 1 flash slot without USB read-back. Uploaded artwork is cached locally so you can switch back anytime.",
    es: "El teclado guarda 1 ranura en memoria flash sin lectura por USB. Tus archivos se guardan localmente para reutilizarlos cuando quieras.",
  },
  tft_gallery_empty: {
    en: "No cached artwork yet. Upload an image or GIF to populate your gallery.",
    es: "Aún no hay imágenes guardadas. Sube una imagen o GIF para llenar tu galería.",
  },
  btn_select_preset: { en: "Select", es: "Seleccionar" },
  btn_flash_preset: { en: "Flash", es: "Subir" },
  btn_delete: { en: "Delete", es: "Eliminar" },

  // Macros
  macros_title: { en: "Macro Studio & Recorder", es: "Estudio y Grabador de Macros" },
  macros_subtitle: {
    en: "Design multi-step keystroke sequences with live recording and persistent JSON storage.",
    es: "Diseña secuencias de teclas con grabación en vivo y guardado persistente en disco.",
  },
  macros_saved: { en: "Saved Macros", es: "Macros Guardadas" },
  macros_new: { en: "New Macro", es: "Nueva Macro" },
  macros_name: { en: "Macro Name", es: "Nombre" },
  macros_trigger: { en: "Trigger Key", es: "Tecla Disparadora" },
  macros_record_start: { en: "Record Keys", es: "Grabar Teclas" },
  macros_record_stop: { en: "Stop Recording", es: "Detener Grabación" },
  macros_recording_hint: {
    en: "Press any keys on your keyboard — press & release timings are captured automatically.",
    es: "Pulsa cualquier tecla — los tiempos de pulsación y liberación se graban automáticamente.",
  },
  macros_add_step: { en: "Add Pulse", es: "Agregar Pulsación" },
  macros_clear_steps: { en: "Clear Steps", es: "Limpiar Pasos" },
  macros_save_all: { en: "Save Macros", es: "Guardar Macros" },
  macros_saved_toast: { en: "Macros saved to disk!", es: "¡Macros guardadas en disco!" },
  macros_press: { en: "DOWN", es: "BAJAR" },
  macros_release: { en: "UP", es: "SOLTAR" },

  // Device & Dongle Fix
  dev_title: { en: "USB Diagnostics & 2.4GHz Dongle Fix", es: "Diagnóstico USB y Fix Dongle 2.4GHz" },
  dev_subtitle: {
    en: "Manage HID permissions, diagnose SONiX interfaces, and keep the AK820 Pro 2.4GHz receiver alive across sleep cycles.",
    es: "Gestiona permisos HID, diagnostica interfaces SONiX y evita que el dongle 2.4GHz se congele tras reposo.",
  },
  dev_conn_card: { en: "Hardware Connection", es: "Conexión de Hardware" },
  dev_rescan: { en: "Rescan Devices", es: "Reescanear Dispositivos" },
  dev_udev_card: { en: "Linux HID Permissions (udev)", es: "Permisos HID en Linux (udev)" },
  dev_udev_desc: {
    en: "Grants non-root read/write access to SONiX 0c45 devices for both USB cable (0x8009/0x800a) and 2.4GHz dongle (0xfdfd).",
    es: "Permite acceso sin root a los dispositivos SONiX 0c45 tanto por cable USB (0x8009/0x800a) como por dongle 2.4GHz (0xfdfd).",
  },
  btn_install_udev: { en: "Install udev Rules (pkexec)", es: "Instalar Reglas udev (pkexec)" },
  btn_copy_cmd: { en: "Copy Command", es: "Copiar Comando" },
  dongle_fix_title: {
    en: "AK820 Pro 2.4GHz Sleep-Stall Fix (by druby-luke)",
    es: "Fix de Suspensión del Dongle 2.4GHz (por druby-luke)",
  },
  dongle_fix_why: {
    en: "Linux usbhid never polls vendor interfaces 3 (0xFF60) and 4 (0xFF59) unless opened. Wake-up reports queue up until the 2.4GHz radio stalls. Keeping these interfaces polled prevents the freeze completely.",
    es: "En Linux, usbhid no lee las interfaces vendor 3 (0xFF60) y 4 (0xFF59) si nadie las abre. Los reportes al despertar se acumulan y bloquean el dongle 2.4GHz. Mantenerlas abiertas evita el bloqueo por completo.",
  },
  dongle_inapp_title: { en: "1. Built-in Rust Keepalive (While App Runs)", es: "1. Keepalive Integrado en Rust (Con la App Abierta)" },
  dongle_system_title: { en: "2. Persistent Systemd + udev Service (Always On)", es: "2. Servicio Systemd + udev Persistente (Siempre Activo)" },
  dongle_system_desc: {
    en: "Installs druby-luke's sandboxed systemd keepalive service & udev rule so the 2.4GHz receiver never stalls even when PeripheralsForAll is closed (supports immutable distros too).",
    es: "Instala el servicio systemd aislado y la regla udev de druby-luke para que el receptor 2.4GHz nunca se cuelgue incluso con PeripheralsForAll cerrado (compatible con distros inmutables).",
  },
  btn_install_sysfix: { en: "Install System Fix (pkexec)", es: "Instalar Fix del Sistema (pkexec)" },
  btn_uninstall_sysfix: { en: "Uninstall System Fix", es: "Desinstalar Fix" },
  btn_run_diag: { en: "Refresh Diagnostics", es: "Actualizar Diagnóstico" },
  dongle_diag_title: { en: "Live Hardware & Descriptor Diagnostics", es: "Diagnóstico en Vivo de Descriptores USB" },
  dongle_quirk_title: { en: "Alternative: Kernel Parameter Quirk", es: "Alternativa: Parámetro de Kernel (Quirk)" },
  dongle_quirk_desc: {
    en: "Instead of the systemd service, you can add HID_QUIRK_ALWAYS_POLL to your kernel boot command line (use either this OR the systemd service, not both):",
    es: "En lugar del servicio systemd, puedes activar HID_QUIRK_ALWAYS_POLL en tu kernel al arrancar (usa solo uno de los dos métodos, no ambos):",
  },

  // Theme
  theme_title: { en: "Appearance & Workspace Theme", es: "Apariencia y Tema Visual" },
  theme_subtitle: {
    en: "Personalize surface palette, neon accent tint, corner geometry, and spacing.",
    es: "Personaliza la paleta visual, color de acento, redondeo de bordes y densidad.",
  },
  theme_presets: { en: "Color Schemes", es: "Esquemas de Color" },
  theme_accent: { en: "Accent Color", es: "Color de Acento" },
  theme_radius: { en: "Corner Radius", es: "Redondeo de Bordes" },
  theme_density: { en: "Interface Density", es: "Densidad de Interfaz" },

  // Settings & Credits
  settings_title: { en: "Settings, Changelog & Credits", es: "Ajustes, Cambios y Créditos" },
  settings_subtitle: {
    en: "Configure language, startup behavior, view release history, and acknowledge community contributors.",
    es: "Configura el idioma, comportamiento al inicio, historial de versiones y créditos de la comunidad.",
  },
  settings_lang: { en: "Interface Language", es: "Idioma de la Interfaz" },
  settings_startup: { en: "Startup Automation", es: "Automatización al Iniciar" },
  settings_autoconnect: {
    en: "Auto-connect & restore saved RGB lighting profile on launch",
    es: "Conectar automáticamente y restaurar la iluminación RGB al abrir",
  },
  settings_autokeepalive: {
    en: "Start built-in 2.4GHz Dongle Keepalive automatically on launch",
    es: "Iniciar automáticamente el Keepalive 2.4GHz integrado al abrir",
  },
  settings_config_path: { en: "Configuration Directory", es: "Ruta de Configuración" },
  btn_save_settings: { en: "Save Preferences", es: "Guardar Preferencias" },
  settings_saved: { en: "Preferences saved!", es: "¡Preferencias guardadas!" },
  credits_title: { en: "Credits & Open-Source Attribution", es: "Créditos y Reconocimientos" },
  changelog_title: { en: "Version History & Patch Notes", es: "Historial de Versiones y Parches" },

  // Logs
  logs_title: { en: "Live Event Console", es: "Consola de Eventos en Vivo" },
  logs_subtitle: {
    en: "Real-time Rust HID driver telemetry, TFT chunk progress, and 2.4GHz keepalive events.",
    es: "Telemetría en tiempo real del driver HID en Rust, transferencias TFT y eventos del keepalive 2.4GHz.",
  },
  btn_copy_logs: { en: "Copy All", es: "Copiar Todo" },
  btn_clear_logs: { en: "Clear", es: "Limpiar" },
  logs_autoscroll: { en: "Auto-scroll", es: "Auto-scroll" },
  logs_empty: { en: "No log events recorded yet.", es: "No hay eventos registrados aún." },
  copied: { en: "Copied to clipboard!", es: "¡Copiado al portapapeles!" },
};

export function createTranslator(lang: string) {
  const code: Lang = lang === "es" ? "es" : "en";
  return (key: string): string => {
    const entry = dict[key];
    if (!entry) return key;
    return entry[code];
  };
}
