# Hub & Tools

<table>
  <tr>
    <td width="25%"><a href="docs/screenshots/home.png"><img src="docs/screenshots/home.png" alt="Главная — Partner Portal и локальный трекер" width="170"></a></td>
    <td width="25%"><a href="docs/screenshots/tasks.png"><img src="docs/screenshots/tasks.png" alt="Задачи — список и прогресс" width="170"></a></td>
    <td width="25%"><a href="docs/screenshots/support.png"><img src="docs/screenshots/support.png" alt="Поддержка — экран «Пока недоступно»" width="170"></a></td>
    <td width="25%"><a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" alt="Настройки — переключатель уведомлений и меню" width="170"></a></td>
  </tr>
</table>

[📥 Скачать APK для Android](https://expo.dev/artifacts/eas/jkuzxUeb5WFPXY-8A73G6tdOEit5NDZxh6ApSYMSNQY.apk) · [Сборка в Expo](https://expo.dev/accounts/vlad6867911/projects/hub-and-tools/builds/7801f8a3-3f06-44c9-9fc2-beb95a1ac748)

Мобильное приложение на Expo SDK 58 и TypeScript. Главный экран Partner Portal содержит четыре брендированных перехода, Balance Tracker и Task Checklist. На Android и iOS сайты партнёров открываются в `react-native-webview`. Операции с локальным балансом и показатели используют демонстрационные данные.

Баланс, отметки задач и загрузка показателей хранятся в Context API. Отметки, сделанные на главном экране или во вкладке Tasks, обновляют прогресс в обеих карточках аналитики. Чекбоксы анимируются через `Animated`, а нижняя панель размывает фон через `expo-blur`. На Android 11 и ниже используется полупрозрачный фон панели.

## WebView и обработка редиректов

1win, Mostbet, Pin-Up и Aviator используют один экран WebView с разными стартовыми адресами и цветами шапки. Переходы верхнего уровня обрабатываются через `onShouldStartLoadWithRequest`, а запросы партнёра на новое окно — через нативную обработку окна и `onOpenWindow`. [Экран WebView](src/webview/ServiceBrowser.tsx) · [Правила маршрутизации](src/webview/navigation.ts)

1. **HTTP(S)-редиректы.** Обычные переходы и серверные редиректы в пределах открытого окна обрабатывает сам WebView. Он может переходить между доменами с учётом сетевых ограничений платформы. Стрелка в шапке и системная кнопка **Назад** на Android возвращают по истории WebView.
2. **Переходы в другие приложения.** Если ссылка использует поддерживаемую схему или ведёт на настроенный HTTPS App Link / Universal Link, нативный модуль передаёт её системе. Для Android `intent:` приложение извлекает ссылку и проверяет указанный пакет по встроенным правилам или `EXPO_PUBLIC_WEBVIEW_INTENT_PACKAGES`. На Android API 24–29 запуск внешнего приложения по HTTPS требует указать такой пакет в `intent:`. Если подходящий обработчик недоступен, WebView открывает допустимый `browser_fallback_url` из `intent:` или показывает сообщение. [Нативный обработчик](modules/hub-web-handoff)
3. **Платёжные окна и 3D Secure.** При запросе нового окна нативные сборки Android и iOS подключают дочернее окно, созданное веб-движком. Так сохраняются POST-запрос, cookies и связь с исходной страницей через `window.opener`, в том числе когда форма отправляется после `about:blank`. Шлюз может пройти цепочку редиректов и вернуть результат исходной странице. Ссылки, запрашивающие ещё одну вкладку из платёжного окна, продолжают переход в текущем платёжном окне. Expo Go поддерживает простое открытие окна по готовому URL. Для проверки передачи POST и возврата результата нужна нативная сборка. [Патчи WebView](patches)
4. **Ошибки и вход через браузер.** При сбое загрузки основной страницы доступна кнопка **Повторить**. После ошибки платёжного окна кнопка **Вернуться на сайт** закрывает окно и позволяет сверить статус операции на странице партнёра. Глобус в шапке открывает сайт в системном браузере для сценариев вроде входа через Google. [Правила OAuth Google](https://developers.google.com/identity/protocols/oauth2/policies)

Редиректы `302` и `303`, тестовый 3D Secure, POST в новое окно и возврат из внешнего приложения проверены на Android-стенде. Полный прогон на iOS ещё предстоит. [Результаты прогонов](docs/PROJECT.md)

## Запуск

Установите Node.js 24.3+ из ветки 24 или Node.js 26+ и зависимости проекта.

```sh
npm ci
```

### Браузер

```sh
npm run web
```

Откройте адрес, который напечатает Expo. По умолчанию это `http://localhost:8081`. Страница партнёра даёт ссылку для открытия его сайта в отдельной вкладке. В режиме `EXPO_PUBLIC_WEBVIEW_DEMO=1` на странице работает стенд через iframe.

### Android

Для полной проверки WebView нужна отдельная Android debug-сборка. Установите Git, JDK 17 и Android Studio. В SDK Manager установите Android SDK Platform 37, Build-Tools 37.0.0, NDK 27.1.12297006 и Platform-Tools. Подойдёт эмулятор с Android API 36.1 или подключённый Android-телефон с включённой отладкой по USB. Для эмулятора и первой сборки подготовьте 10–15 ГБ свободного места.

В macOS с SDK по стандартному пути выполните в корне проекта:

```bash
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export JAVA_HOME="$(/usr/libexec/java_home -v 17)"
export PATH="$ANDROID_HOME/platform-tools:$PATH"
adb devices
npx expo run:android
```

`adb devices` должен показать запущенный AVD или телефон со статусом `device`. При первом запуске `npm ci` применяет патчи к закреплённой версии `react-native-webview`. `expo run:android` собирает и устанавливает debug-приложение с нативным платёжным окном и обработчиком внешних ссылок. Если Metro уже запущен через `npm run start -- --localhost`, выполните `adb reverse tcp:8081 tcp:8081` и используйте `npx expo run:android --no-bundler`.

Если вручную установленный debug APK сообщает, что не может загрузить JS, оставьте Metro запущенным и выполните `adb reverse tcp:8081 tcp:8081`. Откройте меню разработчика командой `adb shell input keyevent KEYCODE_MENU`. Выберите **Settings → Debug server host & port for device**, введите `127.0.0.1:8081` и перезагрузите приложение.

Для быстрого запуска стандартных экранов в Expo Go есть `npm run android`. Новые платёжные окна с сохранением POST, точный запуск HTTPS App Links и проверка камеры рассчитаны на debug-сборку.

Для Expo Go на телефоне используйте `npx expo start --go --lan` и QR-код из терминала. Если телефон не открывает `http://<IP Mac>:8081/status` в браузере, запустите `npx expo start --go --tunnel` и откройте ссылку новой сессии. Для Expo Tunnel нужен вход в Expo CLI через `npx expo login`. [Подключение к серверу Expo](https://docs.expo.dev/troubleshooting/development-server-connection/)

### iOS

Установите Xcode с iOS Simulator и CocoaPods. После `npm ci` запустите `npx expo run:ios` для нативного платёжного окна и Universal Links. Сценарий съёмки проверьте на iPhone с камерой.

## Адреса сервисов

| Кнопка | Стартовый адрес |
| --- | --- |
| 1win | [1wmeoz.life/ru/casino](https://1wmeoz.life/ru/casino?sub1=2omnm9k.1feb.4lc6a7&sub2=dopparam) |
| Mostbet | [Регистрация](https://rtwwdmmb.com/casino/registration?cid=8518822687&pid=177725&sip=0&pr=PROMO101) |
| Pin-Up | [pinup.africa](https://pinup.africa/) |
| Aviator | [Демо Aviator от SPRIBE](https://demo.spribe.io/launch/aviator) |

Публичные стартовые URL можно переопределить через `.env.local` по образцу [.env.example](.env.example). Значения `EXPO_PUBLIC_*` попадают в приложение. Хосты HTTPS App Links для запуска внешних приложений указываются в `EXPO_PUBLIC_WEBVIEW_APP_LINK_HOSTS`, а дополнительные схемы приложений без двоеточия — в `EXPO_PUBLIC_WEBVIEW_APP_SCHEMES`. В `EXPO_PUBLIC_WEBVIEW_INTENT_PACKAGES` можно задать имена известных Android-пакетов, которые приложение использует для выбора обработчика, если их указывает ссылка `intent:`. После изменения `.env.local` перезапустите Metro.

## Проверка WebView

### Как проверить WebView на Android

Для прогона стенда задайте `EXPO_PUBLIC_WEBVIEW_DEMO=1` в `.env.local`, перезапустите Metro и откройте debug-сборку. Каждая из четырёх кнопок откроет свой маршрут стенда. Сверьте заголовок и цвет хедера с выбранным сервисом. Остальные сценарии достаточно пройти у одного сервиса, так как экран WebView общий. Для проверки сайтов партнёров удалите переменную из `.env.local` и снова запустите Metro.

| Действие | Ожидаемый результат |
| --- | --- |
| **Test loading indicator** | До появления **Slow page loaded** вверху видна полоса загрузки. |
| **Test HTTP redirect**, затем системная кнопка **Назад** | После `302` видна **Redirect complete**. Первое нажатие возвращает на стенд, следующее открывает главный экран. Стрелка в шапке также ведёт по истории. |
| **Open payment window** → **Continue to 3D Secure** → **Approve test challenge** | В платёжном окне открывается имитация 3D Secure. После подтверждения редирект `303` приводит к **Test payment complete**. |
| **Open payment window** → **Open 3D Secure in a frame** → **Approve test challenge** | Проверка и результат отображаются внутри iframe под платёжной формой. |
| **Open payment redirect through opener** | В отдельном APK окно сразу переходит со страницы ожидания к **Test payment window**. В Expo Go этот тест остаётся на странице ожидания, поскольку новое окно теряет связь с исходной страницей. |
| **Open payment window** → **Open gateway in a new tab** при настроенном втором origin | Второй шлюз открывается в текущем платёжном окне. Пройдите **Continue to 3D Secure** и **Approve test challenge**, чтобы увидеть **Test payment complete**. |
| **Open payment window** → **Test gateway access denied** | После HTTP 403 появляется сообщение **Платёжная страница недоступна**. **Вернуться на сайт** закрывает окно. |
| **Open and POST directly**, затем отдельно **Open an empty window, then POST** | В обоих случаях **Native 3D Secure test** подтверждает получение исходного POST и cookie. Нажмите **Approve test challenge**, затем **Return result to original page**. Окно закроется, а на исходной странице появится **Original page received the test result**. |
| **Open mail app**, затем вернитесь системной кнопкой | Если установлен почтовый клиент, система открывает его или предлагает выбрать. При возврате стенд остаётся открытым. Отправлять письмо не требуется. |
| **Open Maps via HTTPS** и **Redirect to Maps via HTTPS** | Обычная ссылка и переход после `302` открывают Google Maps, если Android зарегистрировал приложение для этого адреса. Вернитесь системной кнопкой и проверьте, что стенд остался открыт. При недоступном обработчике на стенде появляется сообщение. |
| **Open Maps via Android intent** | Установленный Maps открывается как внешнее приложение. При его отсутствии открывается **Maps fallback opened**. После возврата или перехода назад доступен стенд. |
| **Test Android intent fallback**, **Test missing app** и **Test blocked destination** | Первая ссылка открывает **Intent fallback opened**, вторая показывает сообщение об отсутствии обработчика, третья показывает сообщение о заблокированном адресе. |
| **Test error and retry**, затем **Test connection error** | После HTTP 503 и разрыва соединения экран предлагает **Повторить**. Нажмите и дождитесь **Retry succeeded**. |
| **Choose a file** | Выберите любой тестовый файл. Под полем видны имя и размер. При отмене новое вложение не появляется. |
| **Take a photo** | Открывается системная камера. Сделайте и подтвердите снимок. Под полем появляются имя и ненулевой размер. Повторите с отменой и проверьте, что предыдущее вложение сохранилось. |

Если на эмуляторе нет файла для выбора, создайте тестовый и загрузите его в папку **Downloads**.

```bash
webview_test_file=$(mktemp -t hub-webview)
printf 'Hub & Tools WebView test\n' > "$webview_test_file"
adb push "$webview_test_file" /sdcard/Download/hub-webview-test.txt
```

Для прогона второго origin добавьте `EXPO_PUBLIC_WEBVIEW_DEMO_GATEWAY_ORIGIN=http://127.0.0.1:8082` в `.env.local` и перезапустите Metro с `--localhost`. Подключите оба порта:

```bash
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8082 tcp:8081
```

Нажмите **Redirect to a second gateway origin**. Адрес под заголовком должен измениться на `http://127.0.0.1:8082`. Пройдите 3D Secure и проверьте, что открылась страница **Test payment complete**.

Для дополнительной проверки офлайна на устройстве отключите Wi-Fi и мобильные данные, затем откройте HTTPS-сайт партнёра. Дождитесь ошибки с кнопкой **Повторить**. Включите сеть и нажмите её, чтобы повторно загрузить сайт.

Для прогона камеры на Android Emulator используйте AVD с 4 ГБ RAM. На AVD с 2 ГБ система завершила приложение в фоне во время съёмки. С 4 ГБ этот сценарий прошёл до получения JPEG в WebView.

Все платёжные формы стенда принимают демонстрационные данные. Для проверки конкретного сервиса укажите выданный им тестовый URL в `.env.local`, затем пройдите предоставленный тестовый сценарий и проверьте возврат к результату. [Статус Android и iOS](docs/PROJECT.md)

### Как проверить WebView на iOS

Задайте `EXPO_PUBLIC_WEBVIEW_DEMO=1` в `.env.local`, запустите `npx expo run:ios` и откройте каждый из четырёх сервисов. Используйте ожидаемые результаты из таблицы для индикатора, редиректа, истории, обоих вариантов POST в новое окно, 3D Secure в iframe, почтового приложения, выбора файла и повтора после ошибки. На iPhone повторите съёмку с подтверждением и отменой.

Для прогона Universal Links установите Google Maps на тестовом iPhone. По очереди нажмите **Open Maps via HTTPS** и **Redirect to Maps via HTTPS**. После каждого открытия Maps переключитесь обратно в Hub & Tools и проверьте возврат к стенду. На устройстве без Maps проверьте сообщение о недоступном обработчике. Для тестовой ссылки партнёра добавьте её хост в `EXPO_PUBLIC_WEBVIEW_APP_LINK_HOSTS` и установите целевое приложение. [Поддержка Universal Links в Google Maps](https://developers.google.com/maps/documentation/urls/ios-urlscheme#universal_links_and_google_maps)

## Проверки

```sh
npm run typecheck
npm run build:web
npx expo export --platform android
```

[Контекст и оставшиеся этапы](docs/PROJECT.md) · [Референс главного экрана](docs/home-reference.png)
