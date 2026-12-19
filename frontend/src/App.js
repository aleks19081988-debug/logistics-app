import React, { useState, useEffect, useCallback } from 'react';
import './App.css';

const API_URL = 'https://logistics-backend-3vj1.onrender.com';
const ADMIN_PIN = '0000';
const CONTACTS_PIN = '1111';

function App() {
  const [routes, setRoutes] = useState({});
  const [loading, setLoading] = useState(true);

  // Авторизация
  const [loginInput, setLoginInput] = useState('');
  const [authRole, setAuthRole] = useState(null);
  const [assignedVehicle, setAssignedVehicle] = useState(null);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [loginError, setLoginError] = useState('');

  // Поиск и Рассылка
  const [searchQuery, setSearchQuery] = useState('');
  const [archiveResults, setArchiveResults] = useState([]);
  const [searchingArchive, setSearchingArchive] = useState(false);
  const [notifying, setNotifying] = useState(false);

  // Погода
  const [weather, setWeather] = useState(null);

  // Модалка контактов ТТ
  const [isContactsOpen, setIsContactsOpen] = useState(false);
  const [ttContacts, setTtContacts] = useState([]);
  const [ttSearchQuery, setTtSearchQuery] = useState('');
  const [contactsLoading, setContactsLoading] = useState(false);

  // Модалка графика смен
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [monthScheduleData, setMonthScheduleData] = useState(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);

  // Модалка статистики доставок (Админ)
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [statsData, setStatsData] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Модалка деталей
  const [activeDetailsDoc, setActiveDetailsDoc] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsData, setDetailsData] = useState(null);
  const [isCurrentDocPickupCash, setIsCurrentDocPickupCash] = useState(false);

  const fetchWeather = useCallback(() => {
    fetch('https://api.open-meteo.com/v1/forecast?latitude=50.4501&longitude=30.5234&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum&timezone=auto')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.daily) {
          const maxT = data.daily.temperature_2m_max[1];
          const minT = data.daily.temperature_2m_min[1];
          const wcode = data.daily.weathercode[1];
          const precipProb = data.daily.precipitation_probability_max ? data.daily.precipitation_probability_max[1] : 0;
          const precipSum = data.daily.precipitation_sum ? data.daily.precipitation_sum[1] : 0;

          setWeather({
            tempMax: Math.round(maxT),
            tempMin: Math.round(minT),
            desc: getWeatherDescription(wcode),
            precipitationProbability: precipProb,
            precipitationSum: precipSum
          });
        }
      })
      .catch((err) => console.error('Ошибка загрузки погоды:', err));
  }, []);

  useEffect(() => {
    const savedRole = localStorage.getItem('vegtam_role');
    const savedVehicle = localStorage.getItem('vegtam_vehicle');

    if (savedRole) {
      setAuthRole(savedRole);
      if (savedRole === 'DRIVER' && savedVehicle) {
        setAssignedVehicle(savedVehicle);
      }
    }
    fetchData();
    fetchWeather();
    fetchTtContacts();
  }, [fetchWeather]);

  const fetchTtContacts = () => {
    setContactsLoading(true);
    fetch(`${API_URL}/api/tt-contacts`)
      .then((res) => {
        if (!res.ok) throw new Error('Backend route not found');
        return res.json();
      })
      .then((data) => {
        setTtContacts(data.contacts || []);
        setContactsLoading(false);
      })
      .catch(() => {
        setContactsLoading(false);
      });
  };

  const fetchMonthSchedule = () => {
    setScheduleLoading(true);
    setIsScheduleModalOpen(true);
    fetch(`${API_URL}/api/month-schedule`)
      .then((res) => res.json())
      .then((data) => {
        setMonthScheduleData(data);
        setScheduleLoading(false);
      })
      .catch((err) => {
        console.error('Ошибка загрузки графика:', err);
        setScheduleLoading(false);
      });
  };

  const fetchStatistics = () => {
    setStatsLoading(true);
    setIsStatsOpen(true);
    fetch(`${API_URL}/api/statistics/deliveries-by-vehicle`)
      .then((res) => res.json())
      .then((data) => {
        setStatsData(data.stats || {});
        setStatsLoading(false);
      })
      .catch((err) => {
        console.error('Ошибка загрузки статистики:', err);
        setStatsLoading(false);
      });
  };

  const getWeatherDescription = (code) => {
    if (code === 0) return '☀️ Ясно';
    if ([1, 2, 3].includes(code)) return '⛅ Переменная облачность';
    if ([45, 48].includes(code)) return '🌫️ Туман';
    if ([51, 53, 55, 56, 57].includes(code)) return '🌧️ Морось';
    if ([61, 63, 65, 66, 67].includes(code)) return '🌧️ Дождь';
    if ([71, 73, 75, 77].includes(code)) return '❄️ Снег';
    if ([95, 96, 99].includes(code)) return '⛈️ Гроза';
    return '🌤️ Облачно';
  };

  useEffect(() => {
    if (selectedVehicle === 'SEARCH' && searchQuery.trim().length >= 3) {
      setSearchingArchive(true);
      fetch(`${API_URL}/api/search-archive/${encodeURIComponent(searchQuery.trim())}`)
        .then((res) => res.json())
        .then((data) => {
          setArchiveResults(data.results || []);
          setSearchingArchive(false);
        })
        .catch((err) => {
          console.error('Ошибка поиска в архиве:', err);
          setSearchingArchive(false);
        });
    } else {
      setArchiveResults([]);
    }
  }, [searchQuery, selectedVehicle]);

  const fetchData = () => {
    setLoading(true);
    fetch(`${API_URL}/api/routes-by-vehicle`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        setRoutes(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Ошибка загрузки:', err);
        setLoading(false);
      });
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    const query = loginInput.trim().toLowerCase();

    if (!query) {
      setLoginError('Пожалуйста, введите номер авто');
      return;
    }

    if (query === ADMIN_PIN) {
      setAuthRole('ADMIN');
      localStorage.setItem('vegtam_role', 'ADMIN');
      localStorage.removeItem('vegtam_vehicle');
      const firstVehicle = Object.keys(routes)[0] || null;
      setSelectedVehicle(firstVehicle);
      return;
    }

    if (query === CONTACTS_PIN) {
      setAuthRole('CONTACTS');
      setAssignedVehicle(null);
      setSelectedVehicle(null);
      setTtSearchQuery('');
      localStorage.setItem('vegtam_role', 'CONTACTS');
      localStorage.removeItem('vegtam_vehicle');
      if (ttContacts.length === 0) {
        fetchTtContacts();
      }
      return;
    }

    const vehicles = Object.keys(routes);
    const matchedVehicle = vehicles.find((v) =>
      v.toLowerCase().includes(query) || query.includes(v.toLowerCase().replace(/\s+/g, ''))
    );

    if (matchedVehicle) {
      setAuthRole('DRIVER');
      setAssignedVehicle(matchedVehicle);
      localStorage.setItem('vegtam_role', 'DRIVER');
      localStorage.setItem('vegtam_vehicle', matchedVehicle);
    } else {
      setLoginError(`Автомобиль с номером "${loginInput}" не найден в маршрутах на сегодня.`);
    }
  };

  const handleLogout = () => {
    setAuthRole(null);
    setAssignedVehicle(null);
    setSelectedVehicle(null);
    setTtSearchQuery('');
    setLoginInput('');
    localStorage.removeItem('vegtam_role');
    localStorage.removeItem('vegtam_vehicle');
  };

  const handleNotifyDrivers = () => {
    if (!window.confirm('Разослать сегодняшний маршрут экипажам в Telegram?')) {
      return;
    }

    setNotifying(true);
    fetch(`${API_URL}/api/notify-drivers`, { method: 'POST' })
      .then((res) => res.json())
      .then((res) => {
        setNotifying(false);
        if (res.status === 'success') {
          alert(`Успешно! Найдено экипажей: ${res.found_crews}. Отправлено сообщений: ${res.notified_users}`);
        } else {
          alert(`Ошибка рассылки: ${res.message || 'Неизвестная ошибка'}`);
        }
      })
      .catch((err) => {
        setNotifying(false);
        alert(`Ошибка подключения к серверу: ${err.message}`);
      });
  };

  const handleOpenDetails = (docNum, isPickupCash) => {
    if (!docNum) return;
    setActiveDetailsDoc(docNum);
    setIsCurrentDocPickupCash(isPickupCash);
    setDetailsLoading(true);
    setDetailsData(null);

    fetch(`${API_URL}/api/delivery-details/${docNum}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        setDetailsData(data);
        setDetailsLoading(false);
      })
      .catch((err) => {
        console.error('Ошибка загрузки деталей:', err);
        setDetailsLoading(false);
      });
  };

  const handleCloseDetails = () => {
    setActiveDetailsDoc(null);
    setDetailsData(null);
    setIsCurrentDocPickupCash(false);
  };

  const handleSelectVehicle = (vehicle) => {
    setSearchQuery('');
    setArchiveResults([]);
    if (selectedVehicle === vehicle) {
      setSelectedVehicle(null);
    } else {
      setSelectedVehicle(null);
      setTimeout(() => {
        setSelectedVehicle(vehicle);
      }, 50);
    }
  };

  if (loading) {
    return (
      <div className="loader-container notranslate" translate="no">
        <div className="loader-box">
          <img src="/logo192.png" alt="VEGTAM" className="loader-logo" onError={(e) => { e.target.src = '/favicon.ico'; }} />
          <div className="custom-speedometer">
            <img src="/speedometer-bg.jpg" alt="Speedometer" className="speedometer-img" />
            <div className="speedometer-real-needle"></div>
            <div className="speedometer-real-center"></div>
          </div>
          <div className="loader-text">Загрузка маршрутов...</div>
        </div>
      </div>
    );
  }

  if (!authRole) {
    return (
      <div className="container notranslate" translate="no" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh' }}>
        <div style={{ backgroundColor: '#fff', borderRadius: '16px', padding: '30px 20px', width: '100%', maxWidth: '400px', boxShadow: '0 8px 24px rgba(0,0,0,0.12)', textAlign: 'center' }}>
          <img src="/logo192.png" alt="VEGTAM" style={{ width: '70px', marginBottom: '10px' }} onError={(e) => { e.target.src = '/favicon.ico'; }} />
          <h2 style={{ margin: '0 0 20px 0', color: '#2c3e50' }}>VEGTAM LOGISTICS</h2>

          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', fontSize: '14px', color: '#666', marginBottom: '8px', textAlign: 'left', fontWeight: 'bold' }}>
                Введите номер авто:
              </label>
              <input
                type="text"
                placeholder="Например: AI6543PX"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                style={{
                  width: '100%', padding: '14px', fontSize: '18px', borderRadius: '8px',
                  border: '2px solid #007bff', textAlign: 'center', fontWeight: 'bold', outline: 'none', boxSizing: 'border-box'
                }}
                autoFocus
              />
            </div>

            {loginError && (
              <div style={{ color: '#dc3545', fontSize: '14px', marginBottom: '15px', backgroundColor: '#f8d7da', padding: '10px', borderRadius: '6px' }}>
                {loginError}
              </div>
            )}

            <button
              type="submit"
              style={{
                width: '100%', padding: '14px', backgroundColor: '#007bff', color: '#fff',
                border: 'none', borderRadius: '8px', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer'
              }}
            >
              🚚 Войти в маршрут
            </button>
          </form>
        </div>
      </div>
    );
  }

  const vehicles = Object.keys(routes);

  const allPoints = [];
  Object.entries(routes).forEach(([vehicle, points]) => {
    if (Array.isArray(points)) {
      points.forEach((point) => {
        allPoints.push({ ...point, _vehicle: vehicle });
      });
    }
  });

  const filteredPoints = searchQuery.trim() === ''
    ? []
    : allPoints.filter((point) => {
        const query = searchQuery.toLowerCase().trim();
        return Object.values(point).some((val) =>
          String(val).toLowerCase().includes(query)
        );
      });

  const getValFromPoint = (point, possibleNames) => {
    const keys = Object.keys(point).filter((k) => !k.startsWith('_'));
    for (const name of possibleNames) {
      const target = name.toLowerCase();
      for (const key of keys) {
        const cleanKey = key.trim().toLowerCase();
        if (cleanKey === target || cleanKey.includes(target)) {
          const val = String(point[key]).trim();
          if (val) return val;
        }
      }
    }
    return '';
  };

  const getSortedPoints = (pointsArray) => {
    if (!Array.isArray(pointsArray)) return [];

    return [...pointsArray].sort((a, b) => {
      const boA = getValFromPoint(a, ['код бо', 'кодбо', 'код б.о.', 'бо']);
      const boB = getValFromPoint(b, ['код бо', 'кодбо', 'код б.о.', 'бо']);

      if (!boA && !boB) return 0;
      if (!boA) return 1;
      if (!boB) return -1;

      return boA.localeCompare(boB, undefined, { numeric: true, sensitivity: 'base' });
    });
  };

  const parseNum = (strVal) => {
    if (!strVal) return 0;
    const cleaned = String(strVal).replace(',', '.').replace(/[^0-9.]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  };

  const calculateTotals = (pointsArray) => {
    if (!Array.isArray(pointsArray)) return { count: 0, weight: 0, volume: 0 };

    let totalWeight = 0;
    let totalVolume = 0;

    pointsArray.forEach((point) => {
      const weightStr = getValFromPoint(point, ['вага']);
      const volumeStr = getValFromPoint(point, ['об\'єм', 'обем', 'объем']);

      totalWeight += parseNum(weightStr);
      totalVolume += parseNum(volumeStr);
    });

    return {
      count: pointsArray.length,
      weight: Math.round(totalWeight * 100) / 100,
      volume: Math.round(totalVolume * 100) / 100,
    };
  };

  const renderCard = (point, idx, showVehicleBadge = false) => {
    const docNum = getValFromPoint(point, ['№ док-ту', '№ док', 'док-ту', 'номер док']);
    const city = getValFromPoint(point, ['факт.місто доставки', 'місто', 'город']);
    const street = getValFromPoint(point, ['вулиця', 'улица']);
    const house = getValFromPoint(point, ['№ будинку', 'будинок', 'дом']);
    const client = getValFromPoint(point, ['клиент', 'отримувач', 'получатель', 'замовник', 'контрагент', 'фирма']);
    const phone = getValFromPoint(point, ['телефон', 'тел', 'контакт']);
    const weight = getValFromPoint(point, ['вага']);
    const volume = getValFromPoint(point, ['об\'єм', 'обем', 'объем']);
    const warehouse = getValFromPoint(point, ['склад']);
    const driver = getValFromPoint(point, ['водій', 'водитель']);
    const boCode = getValFromPoint(point, ['код бо', 'кодбо', 'код б.о.', 'бо']);

    const payment = getValFromPoint(point, ['оплата']);
    const note = getValFromPoint(point, ['примітка', 'примечание', 'примитка']);

    const noteLower = String(note).toLowerCase();
    const paymentLower = String(payment).toLowerCase();

    const hasPickup = noteLower.includes('pick-up') || noteLower.includes('pickup');
    const isNonCash = paymentLower.includes('б/г') ||
                      paymentLower.includes('б/готівк') ||
                      paymentLower.includes('безгот') ||
                      paymentLower.includes('картк') ||
                      paymentLower.includes('карта');

    const isCash = (paymentLower.includes('готівк') || paymentLower.includes('налич')) && !isNonCash;
    const isPickupCash = hasPickup && isCash;

    const addressParts = [city, street, house ? `д. ${house}` : ''].filter(Boolean);
    const fullAddress = addressParts.length > 0 ? addressParts.join(', ') : 'Адрес не указан';

    return (
      <div
        key={`${point._vehicle || 'v'}-${idx}-${docNum}`}
        className={`card ${isPickupCash ? 'card-pickup-cash' : ''}`}
      >
        {isPickupCash && (
          <div className="pickup-banner">
            💵 PICK-UP (ГОТІВКОВИЙ)
          </div>
        )}

        <div className="card-header">
          {showVehicleBadge ? (
            <span className="badge-vehicle">
              🚗 {point._vehicle === 'Без номера авто' ? (
                'Без номера'
              ) : (
                <span className="license-plate">{point._vehicle}</span>
              )}
            </span>
          ) : (
            <span className="point-number">#{idx + 1}</span>
          )}
          {docNum && <span className="doc-num">📄 Док: {docNum}</span>}
        </div>

        {client && <h3>{client}</h3>}

        <p>📍 <strong>Адрес:</strong> {fullAddress}</p>

        {phone && (
          <p>📞 <strong>Тел:</strong> <a href={`tel:${phone}`}>{phone}</a></p>
        )}

        {(weight || volume) && (
          <p>📦 <strong>Параметры:</strong> {weight ? `Вага: ${weight} кг` : ''} {volume ? `| Об'єм: ${volume} м³` : ''}</p>
        )}

        {isPickupCash && (
          <p>💳 <strong>Оплата:</strong> {payment} {note ? `| Примітка: ${note}` : ''}</p>
        )}

        {(warehouse || driver) && (
          <p>ℹ️ {warehouse ? `Склад: ${warehouse}` : ''} {driver ? `| Водій: ${driver}` : ''}</p>
        )}

        {boCode && (
          <p>🏢 <strong>Код БО:</strong> {boCode}</p>
        )}

        <div className="card-actions" style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
          {fullAddress !== 'Адрес не указан' && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`}
              target="_blank"
              rel="noreferrer"
              className="btn-map"
              style={{ flex: 1, textAlign: 'center', textDecoration: 'none' }}
            >
              🗺️ Карта
            </a>
          )}

          {docNum && (
            <button
              className="btn-details"
              onClick={() => handleOpenDetails(docNum, isPickupCash)}
              style={{
                flex: 1,
                backgroundColor: '#007bff',
                color: '#fff',
                border: 'none',
                borderRadius: '6px',
                padding: '8px 12px',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
            >
              📋 Детально
            </button>
          )}
        </div>
      </div>
    );
  };

  const activeVehicleKey = authRole === 'DRIVER' ? assignedVehicle : selectedVehicle;
  const currentPoints = activeVehicleKey && activeVehicleKey !== 'SEARCH' ? routes[activeVehicleKey] || [] : [];
  const sortedCurrentPoints = getSortedPoints(currentPoints);
  const totals = calculateTotals(currentPoints);

  const filteredContacts = ttContacts.filter((contact) => {
    const q = ttSearchQuery.toLowerCase().trim();
    if (!q) return false;
    return (
      (contact.ttName && contact.ttName.toLowerCase().includes(q)) ||
      (contact.address && contact.address.toLowerCase().includes(q)) ||
      (contact.name && contact.name.toLowerCase().includes(q)) ||
      (contact.phone && contact.phone.toLowerCase().includes(q)) ||
      (contact.storePhone && contact.storePhone.toLowerCase().includes(q))
    );
  });

  if (authRole === 'CONTACTS') {
    return (
      <div className="container notranslate" translate="no" style={{ maxWidth: '650px', margin: '24px auto', padding: '0 15px' }}>
        <div style={{ backgroundColor: '#fff', borderRadius: '14px', padding: '20px', boxShadow: '0 6px 20px rgba(0,0,0,0.1)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #eee', paddingBottom: '12px', marginBottom: '16px' }}>
            <h3 style={{ margin: 0, color: '#2c3e50' }}>📇 Контакти ТТ</h3>
            <button
              onClick={handleLogout}
              style={{
                backgroundColor: '#dc3545', color: '#fff', border: 'none', borderRadius: '6px',
                padding: '6px 12px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer'
              }}
            >
              🚪 Выйти
            </button>
          </div>

          <div className="search-input-wrapper" style={{ marginBottom: '15px' }}>
            <input
              type="text"
              className="search-input"
              placeholder="Введите название ТТ, адрес или телефон..."
              value={ttSearchQuery}
              onChange={(e) => setTtSearchQuery(e.target.value)}
              autoFocus
              style={{ width: '100%', padding: '12px', fontSize: '16px', borderRadius: '8px', border: '2px solid #28a745', boxSizing: 'border-box' }}
            />
          </div>

          {contactsLoading ? (
            <div style={{ textAlign: 'center', padding: '20px', color: '#666' }}>Загрузка базы контактов...</div>
          ) : ttSearchQuery.trim() === '' ? (
            <div style={{ textAlign: 'center', padding: '30px', color: '#888' }}>
              Введите название торговой точки в поиск выше, чтобы увидеть контакты.
            </div>
          ) : filteredContacts.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {filteredContacts.map((c, i) => (
                <div key={i} style={{ border: '1px solid #e9ecef', borderRadius: '8px', padding: '12px', backgroundColor: '#f8f9fa' }}>
                  <div style={{ fontWeight: 'bold', color: '#2c3e50', fontSize: '15px', marginBottom: '4px' }}>
                    🏢 {c.ttName || 'ТТ без названия'}
                  </div>
                  {c.address && <div style={{ fontSize: '13px', color: '#666', marginBottom: '6px' }}>📍 {c.address}</div>}
                  <div style={{ fontSize: '14px', color: '#333', marginTop: '6px', borderTop: '1px solid #ddd', paddingTop: '6px' }}>
                    👤 <strong>{c.name || '—'}</strong> ({c.position || 'Сотрудник'})
                  </div>
                  <div style={{ fontSize: '15px', color: '#007bff', fontWeight: 'bold', marginTop: '4px' }}>
                    📞 Тел: <a href={`tel:${c.phone}`} style={{ color: '#007bff', textDecoration: 'none' }}>{c.phone || 'Нет телефона'}</a>
                  </div>
                  {c.storePhone && (
                    <div style={{ fontSize: '14px', color: '#2c3e50', fontWeight: '600', marginTop: '4px' }}>
                      ☎️ Магазин: <a href={`tel:${c.storePhone}`} style={{ color: '#198754', textDecoration: 'none' }}>{c.storePhone}</a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '20px', color: '#888' }}>
              По запросу "{ttSearchQuery}" ничего не найдено.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="container notranslate" translate="no">
      <header className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>
          <img src="/logo192.png" alt="Icon" className="header-app-icon" onError={(e) => { e.target.src = '/favicon.ico'; }} />
          VEGTAM
        </h1>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            onClick={() => setIsContactsOpen(true)}
            style={{
              backgroundColor: '#28a745', color: '#fff', border: 'none', borderRadius: '6px',
              padding: '6px 12px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer'
            }}
          >
            📇 Контакти ТТ
          </button>

          <button
            onClick={fetchMonthSchedule}
            style={{
              backgroundColor: '#6f42c1', color: '#fff', border: 'none', borderRadius: '6px',
              padding: '6px 12px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer'
            }}
          >
            📅 Графік
          </button>

          {authRole === 'ADMIN' && (
            <>
              <button
                onClick={fetchStatistics}
                style={{
                  backgroundColor: '#fd7e14', color: '#fff', border: 'none', borderRadius: '6px',
                  padding: '6px 12px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer'
                }}
              >
                📊 Статистика
              </button>

              <button
                onClick={handleNotifyDrivers}
                disabled={notifying}
                style={{
                  backgroundColor: '#17a2b8', color: '#fff', border: 'none', borderRadius: '6px',
                  padding: '6px 12px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer'
                }}
              >
                {notifying ? '⏳ Отправка...' : '📢 Оповестить'}
              </button>
            </>
          )}

          <button
            onClick={handleLogout}
            style={{
              backgroundColor: '#dc3545', color: '#fff', border: 'none', borderRadius: '6px',
              padding: '6px 12px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer'
            }}
          >
            🚪 Выйти
          </button>
        </div>
      </header>

      {/* Погода */}
      <div className="summary-card" style={{ padding: '15px 20px', marginBottom: '20px', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <span style={{ fontSize: '32px' }}>🌤️</span>
          <div>
            <div style={{ fontSize: '12px', color: '#8c9ba5', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 'bold' }}>
              Погода на завтра (Киев)
            </div>
            <div style={{ fontSize: '16px', color: '#fff', fontWeight: '600', marginTop: '2px' }}>
              {weather ? weather.desc : 'Загрузка прогноза...'}
            </div>
            {weather && (
              <div style={{ fontSize: '12px', color: '#adb5bd', marginTop: '4px', display: 'flex', gap: '10px' }}>
                <span>💧 Осадки: {weather.precipitationProbability}% ({weather.precipitationSum} мм)</span>
              </div>
            )}
          </div>
        </div>

        {weather && (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '22px', fontWeight: 'bold', color: '#fff' }}>
              {weather.tempMax > 0 ? `+${weather.tempMax}` : weather.tempMax}°C
            </div>
            <div style={{ fontSize: '12px', color: '#adb5bd' }}>
              ночью {weather.tempMin > 0 ? `+${weather.tempMin}` : weather.tempMin}°C
            </div>
          </div>
        )}
      </div>

      {authRole === 'ADMIN' && (
        <div className="vehicle-selector">
          {vehicles.map((v) => (
            <button
              key={v}
              className={`btn-vehicle ${selectedVehicle === v ? 'active' : ''}`}
              onClick={() => handleSelectVehicle(v)}
            >
              {v === 'Без номера авто' ? (
                <span>🚗 Без номера</span>
              ) : (
                <span className="license-plate">{v}</span>
              )}
            </button>
          ))}

          <button
            className={`btn-vehicle btn-search-tab ${selectedVehicle === 'SEARCH' ? 'active' : ''}`}
            onClick={() => handleSelectVehicle('SEARCH')}
          >
            🔍 Поиск
          </button>
        </div>
      )}

      {authRole === 'ADMIN' && selectedVehicle === 'SEARCH' && (
        <div className="search-section">
          <div className="search-input-wrapper">
            <input
              type="text"
              className="search-input"
              placeholder="Введите № документа, адрес, город..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            {searchQuery && (
              <button
                className="btn-clear-search"
                onClick={() => { setSearchQuery(''); setArchiveResults([]); }}
                aria-label="Очистить поиск"
              >
                ✖
              </button>
            )}
          </div>

          <div className="points-list">
            {filteredPoints.map((point, idx) => renderCard(point, idx, true))}

            {searchingArchive && (
              <div style={{ textAlign: 'center', color: '#666', padding: '15px' }}>🔍 Поиск в архиве...</div>
            )}

            {archiveResults.length > 0 && (
              <div style={{ marginTop: '20px' }}>
                <h3 style={{ color: '#fd7e14', borderBottom: '2px solid #fd7e14', paddingBottom: '5px' }}>
                  📁 Найдено в Архиве ({archiveResults.length})
                </h3>
                {archiveResults.map((item, idx) => (
                  <div key={idx} style={{ backgroundColor: '#fff3cd', border: '1px solid #ffeeba', borderRadius: '10px', padding: '15px', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontWeight: 'bold', color: '#856404' }}>
                      <span>📅 Дата: {item.date}</span>
                      <span>📄 Док: {item.doc_num}</span>
                    </div>
                    <p style={{ margin: '4px 0' }}>🚗 <strong>Водитель / Авто:</strong> {item.driver}</p>
                    <p style={{ margin: '4px 0' }}>🏭 <strong>Откуда:</strong> {item.from}</p>
                    <p style={{ margin: '4px 0' }}>📍 <strong>Куда:</strong> {item.to}</p>
                    <p style={{ margin: '8px 0 0 0', backgroundColor: '#fff', padding: '8px', borderRadius: '6px', fontSize: '13px', color: '#333' }}>
                      📦 <strong>Товары:</strong> {item.items}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {searchQuery.trim() !== '' && filteredPoints.length === 0 && archiveResults.length === 0 && !searchingArchive && (
              <div className="no-results">Ничего не найдено в маршрутах на сегодня и в Архиве по запросу "{searchQuery}"</div>
            )}
          </div>
        </div>
      )}

      {activeVehicleKey && activeVehicleKey !== 'SEARCH' && (
        <div className="points-list">
          <h2>
            Маршрут:{' '}
            {activeVehicleKey === 'Без номера авто' ? (
              'Без номера авто'
            ) : (
              <span className="license-plate">{activeVehicleKey}</span>
            )}
          </h2>

          <div className="summary-card">
            <div className="summary-item">
              <span className="summary-label">📍 Точки</span>
              <span className="summary-value">{totals.count}</span>
            </div>
            <div className="summary-divider"></div>
            <div className="summary-item">
              <span className="summary-label">⚖️ Общий вес</span>
              <span className="summary-value">{totals.weight} кг</span>
            </div>
            <div className="summary-divider"></div>
            <div className="summary-item">
              <span className="summary-label">📐 Общий объём</span>
              <span className="summary-value">{totals.volume} м³</span>
            </div>
          </div>

          {sortedCurrentPoints.map((point, idx) => renderCard(point, idx, false))}
        </div>
      )}

      {/* Модальное окно: Контакты ТТ */}
      {isContactsOpen && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex',
          justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '15px'
        }}>
          <div className="modal-content" style={{
            backgroundColor: '#fff', borderRadius: '12px', width: '100%', maxWidth: '650px',
            maxHeight: '90vh', overflowY: 'auto', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #eee', paddingBottom: '10px', marginBottom: '15px' }}>
              <h3 style={{ margin: 0, color: '#333' }}>📇 Справочник контактов ТТ</h3>
              <button onClick={() => setIsContactsOpen(false)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#666' }}>✖</button>
            </div>

            <div className="search-input-wrapper" style={{ marginBottom: '15px' }}>
              <input
                type="text"
                className="search-input"
                placeholder="Введите название ТТ (например, Блокбастер)..."
                value={ttSearchQuery}
                onChange={(e) => setTtSearchQuery(e.target.value)}
                autoFocus
                style={{ width: '100%', padding: '12px', fontSize: '16px', borderRadius: '8px', border: '2px solid #28a745', boxSizing: 'border-box' }}
              />
            </div>

            {contactsLoading ? (
              <div style={{ textAlign: 'center', padding: '20px', color: '#666' }}>Загрузка базы контактов...</div>
            ) : ttSearchQuery.trim() === '' ? (
              <div style={{ textAlign: 'center', padding: '30px', color: '#888' }}>
                Введите название торговой точки в поиск выше, чтобы увидеть контакты.
              </div>
            ) : filteredContacts.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {filteredContacts.map((c, i) => (
                  <div key={i} style={{ border: '1px solid #e9ecef', borderRadius: '8px', padding: '12px', backgroundColor: '#f8f9fa' }}>
                    <div style={{ fontWeight: 'bold', color: '#2c3e50', fontSize: '15px', marginBottom: '4px' }}>
                      🏢 {c.ttName || 'ТТ без названия'}
                    </div>
                    {c.address && <div style={{ fontSize: '13px', color: '#666', marginBottom: '6px' }}>📍 {c.address}</div>}
                    <div style={{ fontSize: '14px', color: '#333', marginTop: '6px', borderTop: '1px solid #ddd', paddingTop: '6px' }}>
                      👤 <strong>{c.name || '—'}</strong> ({c.position || 'Сотрудник'})
                    </div>
                    <div style={{ fontSize: '15px', color: '#007bff', fontWeight: 'bold', marginTop: '4px' }}>
                      📞 Тел: <a href={`tel:${c.phone}`} style={{ color: '#007bff', textDecoration: 'none' }}>{c.phone || 'Нет телефона'}</a>
                    </div>
                    {c.storePhone && (
                      <div style={{ fontSize: '14px', color: '#2c3e50', fontWeight: '600', marginTop: '4px' }}>
                        ☎️ Магазин: <a href={`tel:${c.storePhone}`} style={{ color: '#198754', textDecoration: 'none' }}>{c.storePhone}</a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px', color: '#888' }}>
                По запросу "{ttSearchQuery}" ничего не найдено.
              </div>
            )}

            <button
              onClick={() => setIsContactsOpen(false)}
              style={{
                width: '100%', marginTop: '20px', padding: '12px', backgroundColor: '#6c757d',
                color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer'
              }}
            >
              Закрыть
            </button>
          </div>
        </div>
      )}

      {/* Модальное окно: График смен на завтра */}
      {isScheduleModalOpen && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex',
          justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '15px'
        }}>
          <div className="modal-content" style={{
            backgroundColor: '#fff', borderRadius: '12px', width: '100%', maxWidth: '600px',
            maxHeight: '90vh', overflowY: 'auto', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #eee', paddingBottom: '10px', marginBottom: '15px' }}>
              <h3 style={{ margin: 0, color: '#333' }}>📅 Графік роботи на завтра ({monthScheduleData?.date || '...'})</h3>
              <button onClick={() => setIsScheduleModalOpen(false)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#666' }}>✖</button>
            </div>

            {scheduleLoading ? (
              <div style={{ textAlign: 'center', padding: '30px', color: '#666' }}>Загрузка графика смен...</div>
            ) : monthScheduleData ? (
              <div>
                <h4 style={{ color: '#007bff', borderBottom: '2px solid #007bff', paddingBottom: '4px', marginTop: '5px' }}>
                  🚗 Водії ({monthScheduleData.drivers?.length || 0})
                </h4>
                {monthScheduleData.drivers && monthScheduleData.drivers.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '15px' }}>
                    {monthScheduleData.drivers.map((d, i) => (
                      <div key={i} style={{ border: '1px solid #e9ecef', borderRadius: '8px', padding: '10px', backgroundColor: '#f8f9fa', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontWeight: 'bold', color: '#2c3e50', fontSize: '15px' }}>👤 {d.fio}</div>
                        {d.auto ? (
                          <span className="license-plate" style={{ fontSize: '14px', padding: '4px 8px', backgroundColor: '#e2e3e5', borderRadius: '6px' }}>{d.auto}</span>
                        ) : (
                          <span style={{ fontSize: '12px', color: '#888' }}>Без авто</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#888', fontSize: '14px', marginBottom: '15px' }}>Нет работающих водителей на завтра.</div>
                )}

                <h4 style={{ color: '#28a745', borderBottom: '2px solid #28a745', paddingBottom: '4px', marginTop: '15px' }}>
                  📦 Експедитори ({monthScheduleData.expeditors?.length || 0})
                </h4>
                {monthScheduleData.expeditors && monthScheduleData.expeditors.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {monthScheduleData.expeditors.map((e, i) => (
                      <div key={i} style={{ border: '1px solid #e9ecef', borderRadius: '8px', padding: '10px', backgroundColor: '#f8f9fa' }}>
                        <div style={{ fontWeight: 'bold', color: '#2c3e50', fontSize: '15px' }}>👤 {e.fio}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#888', fontSize: '14px' }}>Нет работающих экспедиторов на завтра.</div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '30px', color: '#888' }}>Не удалось загрузить данные графика.</div>
            )}

            <button
              onClick={() => setIsScheduleModalOpen(false)}
              style={{
                width: '100%', marginTop: '20px', padding: '12px', backgroundColor: '#6c757d',
                color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer'
              }}
            >
              Закрити
            </button>
          </div>
        </div>
      )}

      {/* Модальное окно: Статистика доставок (Админ) */}
      {isStatsOpen && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex',
          justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '15px'
        }}>
          <div className="modal-content" style={{
            backgroundColor: '#fff', borderRadius: '12px', width: '100%', maxWidth: '650px',
            maxHeight: '90vh', overflowY: 'auto', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #eee', paddingBottom: '10px', marginBottom: '15px' }}>
              <h3 style={{ margin: 0, color: '#333' }}>📊 Статистика доставок по авто</h3>
              <button onClick={() => setIsStatsOpen(false)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#666' }}>✖</button>
            </div>

            {statsLoading ? (
              <div style={{ textAlign: 'center', padding: '30px', color: '#666' }}>Розрахунок статистики з архіву...</div>
            ) : statsData && Object.keys(statsData).length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', maxHeight: '55vh', overflowY: 'auto' }}>
                {Object.entries(statsData).map(([vehicle, months]) => (
                  <div key={vehicle} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', backgroundColor: '#f8fafc' }}>
                    <div style={{ fontWeight: 'bold', color: '#007bff', fontSize: '15px', marginBottom: '8px' }}>
                      🚗 {vehicle}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {Object.entries(months).map(([month, count]) => (
                        <div key={month} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px' }}>
                          <span style={{ color: '#475569' }}>📅 Місяць ({month}):</span>
                          <strong style={{ color: '#28a745' }}>{count} доставок</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '30px', color: '#888' }}>В архіві поки немає даних для статистики.</div>
            )}

            <button
              onClick={() => setIsStatsOpen(false)}
              style={{
                width: '100%', marginTop: '20px', padding: '12px', backgroundColor: '#6c757d',
                color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer'
              }}
            >
              Закрити
            </button>
          </div>
        </div>
      )}

      {/* Модальное окно: Детали документа */}
      {activeDetailsDoc && (
        <div className="modal-backdrop" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex',
          justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '15px'
        }}>
          <div className="modal-content" style={{
            backgroundColor: '#fff', borderRadius: '12px', width: '100%', maxWidth: '600px',
            maxHeight: '90vh', overflowY: 'auto', padding: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.2)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #eee', paddingBottom: '10px', marginBottom: '15px' }}>
              <h3 style={{ margin: 0, color: '#333' }}>📦 Детали документа № {activeDetailsDoc}</h3>
              <button onClick={handleCloseDetails} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#666' }}>✖</button>
            </div>

            {detailsLoading ? (
              <div style={{ textAlign: 'center', padding: '30px', color: '#666' }}>Загрузка позиций...</div>
            ) : detailsData && detailsData.items && detailsData.items.length > 0 ? (
              <div>
                <div style={{ marginBottom: '15px', backgroundColor: '#f8f9fa', padding: '10px', borderRadius: '8px' }}>
                  <p style={{ margin: '4px 0' }}>👤 <strong>Отримувач:</strong> {detailsData.items[0].recipient}</p>
                  <p style={{ margin: '4px 0' }}>📍 <strong>Пункт доставки:</strong> {detailsData.items[0].delivery_point}</p>
                </div>

                <h4 style={{ margin: '15px 0 10px 0' }}>Товары в заказе:</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {detailsData.items.map((item, i) => (
                    <div key={i} style={{ border: '1px solid #e9ecef', borderRadius: '8px', padding: '10px', backgroundColor: '#fff' }}>
                      <div style={{ fontWeight: 600, color: '#2c3e50', marginBottom: '4px' }}>{item.name}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#555' }}>
                        <span>Кол-во: <strong>{item.quantity} шт.</strong></span>
                        {isCurrentDocPickupCash && (
                          <span style={{ color: '#28a745', fontWeight: 'bold' }}>{item.price} грн</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {isCurrentDocPickupCash && (
                  <div style={{ marginTop: '15px', paddingTop: '10px', borderTop: '2px solid #eee', display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: 'bold' }}>
                    <span>Итого к оплате наличными:</span>
                    <span style={{ color: '#28a745' }}>
                      {detailsData.items.reduce((sum, item) => sum + parseNum(item.price), 0)} грн
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px', color: '#888' }}>Товары не найдены для данного документа.</div>
            )}

            <button
              onClick={handleCloseDetails}
              style={{
                width: '100%', marginTop: '20px', padding: '12px', backgroundColor: '#6c757d',
                color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer'
              }}
            >
              Закрыть
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

