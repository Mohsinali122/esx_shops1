fx_version 'adamant'

game 'gta5'

description 'ESX Shops — NUI Version with Arabic HTML UI'
lua54 'yes'
version '2.0'

shared_script '@es_extended/imports.lua'

client_scripts {
    '@es_extended/locale.lua',
    'locales/*.lua',
    'config.lua',
    'client/main.lua'
}

server_scripts {
    '@es_extended/locale.lua',
    '@oxmysql/lib/MySQL.lua',
    'locales/*.lua',
    'config.lua',
    'server/main.lua'
}

-- NUI files
ui_page 'html/index.html'

files {
    'html/index.html',
    'html/style.css',
    'html/script.js'
}

dependency 'es_extended'