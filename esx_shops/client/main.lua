-- ============================================
--  esx_shops — client/main.lua  (NUI version)
-- ============================================

local hasAlreadyEnteredMarker, lastZone
local currentAction, currentActionMsg, currentActionData = nil, nil, {}
local isShopOpen = false

-- ── Open the HTML shop UI ─────────────────────────────────────────────────────
local function openShopUI(zone)
    if isShopOpen then return end
    isShopOpen = true

    local balance = ESX.PlayerData.money or 0

    -- Build items list for NUI
    local items = {}
    for _, item in ipairs(Config.Zones[zone].Items) do
        items[#items + 1] = {
            name  = item.name,
            label = item.label,
            price = item.price
        }
    end

    -- Determine a friendly shop label
    local shopLabels = {
        TwentyFourSeven = TranslateCap('shop') .. " 24/7",
        RobsLiquor      = "Rob's Liquor",
        LTDgasoline     = "LTD Gasoline",
    }
    local shopLabel = shopLabels[zone] or TranslateCap('shop')

    SetNuiFocus(true, true)
    SendNUIMessage({
        action    = 'openShop',
        zone      = zone,
        shopLabel = shopLabel,
        balance   = balance,
        items     = items,
        resource  = GetCurrentResourceName()
    })
end

-- ── NUI Callbacks ─────────────────────────────────────────────────────────────
RegisterNUICallback('closeShop', function(data, cb)
    SetNuiFocus(false, false)
    isShopOpen = false
    cb({})
end)

RegisterNUICallback('buyItems', function(data, cb)
    -- data.zone  : zone name
    -- data.items : array of { name, qty }
    local zone = data.zone

    for _, entry in ipairs(data.items) do
        TriggerServerEvent('esx_shops:buyItem', entry.name, entry.qty, zone)
    end

    isShopOpen = false
    SetNuiFocus(false, false)
    cb({})
end)

-- ── Marker enter / exit ────────────────────────────────────────────────────────
local function hasEnteredMarker(zone)
    currentAction     = 'shop_menu'
    currentActionMsg  = TranslateCap('press_menu', ESX.GetInteractKey())
    currentActionData = { zone = zone }
    ESX.TextUI(currentActionMsg)
end

local function hasExitedMarker(zone)
    currentAction = nil
    ESX.HideUI()

    if isShopOpen then
        SendNUIMessage({ action = 'closeShop' })
        SetNuiFocus(false, false)
        isShopOpen = false
    end
end

-- ── Create blips ──────────────────────────────────────────────────────────────
CreateThread(function()
    for k, v in pairs(Config.Zones) do
        for i = 1, #v.Pos do
            if not v.ShowBlip then break end

            local blip = AddBlipForCoord(v.Pos[i])
            SetBlipSprite(blip, v.Type)
            SetBlipScale(blip, v.Size)
            SetBlipColour(blip, v.Color)
            SetBlipAsShortRange(blip, true)

            BeginTextCommandSetBlipName('STRING')
            AddTextComponentSubstringPlayerName(TranslateCap('shops'))
            EndTextCommandSetBlipName(blip)
        end
    end
end)

-- ── Main proximity loop ────────────────────────────────────────────────────────
CreateThread(function()
    while true do
        local sleep = 1500
        local playerCoords = GetEntityCoords(ESX.PlayerData.ped)
        local isInMarker, currentZone = false, nil

        for k, v in pairs(Config.Zones) do
            for i = 1, #v.Pos do
                local distance = #(playerCoords - v.Pos[i])

                if distance < Config.DrawDistance then
                    sleep = 0

                    if v.ShowMarker then
                        DrawMarker(
                            Config.MarkerType,
                            v.Pos[i], 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                            Config.MarkerSize.x, Config.MarkerSize.y, Config.MarkerSize.z,
                            Config.MarkerColor.r, Config.MarkerColor.g, Config.MarkerColor.b,
                            100, false, true, 2, false, nil, nil, false
                        )
                    end

                    if distance < 2.0 then
                        isInMarker  = true
                        currentZone = k
                        lastZone    = k
                    end
                end
            end
        end

        if isInMarker and not hasAlreadyEnteredMarker then
            hasAlreadyEnteredMarker = true
            hasEnteredMarker(currentZone)
        end

        if not isInMarker and hasAlreadyEnteredMarker then
            hasAlreadyEnteredMarker = false
            ESX.HideUI()
            hasExitedMarker(lastZone)
        end

        Wait(sleep)
    end
end)

-- ── Interaction key ────────────────────────────────────────────────────────────
ESX.RegisterInteraction('shop_menu', function()
    openShopUI(currentActionData.zone)
end, function()
    return currentAction ~= nil and currentAction == 'shop_menu' and not isShopOpen
end)