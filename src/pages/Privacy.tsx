import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";

const Privacy = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Политика конфиденциальности — ТОЛКЪ" description="Как ТОЛКЪ собирает, хранит и защищает данные пользователей платформы." path="/privacy" />
      <div className="max-w-3xl mx-auto px-4 py-8">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-6 gap-2">
          <ArrowLeft className="w-4 h-4" />
          Назад
        </Button>

        <h1 className="text-3xl font-bold text-foreground mb-8">Политика конфиденциальности</h1>
        <p className="text-sm text-muted-foreground mb-6">Дата вступления в силу: 30 марта 2026 г.</p>

        <div className="prose prose-sm max-w-none text-foreground space-y-6">
          <section>
            <h2 className="text-xl font-semibold mb-3">1. Какие данные мы собираем</h2>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li><strong>Данные аккаунта:</strong> имя, email-адрес, выбранная роль (ученик/учитель/родитель).</li>
              <li><strong>Данные обучения:</strong> прогресс, результаты упражнений, освоенные слова, статистика активности.</li>
              <li><strong>Загруженные материалы:</strong> тексты, файлы и учебные материалы, загружаемые пользователем.</li>
              <li><strong>Технические данные:</strong> IP-адрес, тип браузера, данные об устройстве для обеспечения работы сервиса.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">2. Как мы используем данные</h2>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Предоставление и улучшение функций Платформы.</li>
              <li>Персонализация обучения на основе прогресса и языкового профиля.</li>
              <li>Обеспечение связи между учителями, учениками и родителями.</li>
              <li>Отправка уведомлений о важных изменениях в сервисе.</li>
              <li>Анализ использования для улучшения качества сервиса.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">3. Защита данных</h2>
            <p className="text-muted-foreground leading-relaxed">
              Мы применяем современные меры безопасности для защиты ваших данных:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2 mt-2">
              <li>Шифрование данных при передаче (TLS/SSL).</li>
              <li>Политики контроля доступа на уровне строк базы данных (RLS).</li>
              <li>Аутентификация с защитой от утечек паролей.</li>
              <li>Ограничение частоты запросов для предотвращения злоупотреблений.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">4. Передача данных третьим лицам</h2>
            <p className="text-muted-foreground leading-relaxed">
              Мы не продаём и не передаём ваши персональные данные третьим лицам, за исключением:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2 mt-2">
              <li>Технических провайдеров, обеспечивающих работу Платформы (хостинг, отправка email).</li>
              <li>Случаев, предусмотренных законодательством.</li>
              <li>Данных, которые вы добровольно делаете публичными (публичные курсы, уроки).</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">5. Связь учитель-ученик</h2>
            <p className="text-muted-foreground leading-relaxed">
              При использовании функций приглашения учеников учитель получает доступ к прогрессу
              и результатам обучения своих учеников. Родители могут просматривать данные прогресса
              связанных детей. Эти данные доступны только в рамках установленных связей.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">6. Хранение данных</h2>
            <p className="text-muted-foreground leading-relaxed">
              Данные хранятся на защищённых серверах. При удалении аккаунта все персональные данные
              удаляются автоматически. Анонимизированные статистические данные могут сохраняться
              для улучшения сервиса.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">7. Ваши права</h2>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Доступ к своим персональным данным.</li>
              <li>Исправление неточных данных.</li>
              <li>Удаление аккаунта и всех связанных данных.</li>
              <li>Экспорт своих данных.</li>
              <li>Отзыв согласия на обработку данных.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">8. Файлы cookie</h2>
            <p className="text-muted-foreground leading-relaxed">
              Платформа использует только технически необходимые файлы cookie для аутентификации
              и обеспечения работы сервиса. Мы не используем рекламные или аналитические cookie
              сторонних сервисов.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">9. Изменения политики</h2>
            <p className="text-muted-foreground leading-relaxed">
              Мы можем обновлять данную Политику конфиденциальности. О существенных изменениях
              пользователи будут уведомлены. Актуальная версия всегда доступна на данной странице.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Privacy;
