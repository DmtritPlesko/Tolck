import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";

const Terms = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Условия использования — ТОЛКЪ" description="Пользовательское соглашение платформы ТОЛКЪ для изучения языков." path="/terms" />
      <div className="max-w-3xl mx-auto px-4 py-8">
        <Button variant="ghost" onClick={() => navigate(-1)} className="mb-6 gap-2">
          <ArrowLeft className="w-4 h-4" />
          Назад
        </Button>

        <h1 className="text-3xl font-bold text-foreground mb-8">Условия использования</h1>
        <p className="text-sm text-muted-foreground mb-6">Дата вступления в силу: 30 марта 2026 г.</p>

        <div className="prose prose-sm max-w-none text-foreground space-y-6">
          <section>
            <h2 className="text-xl font-semibold mb-3">1. Общие положения</h2>
            <p className="text-muted-foreground leading-relaxed">
              Настоящие Условия использования (далее — «Условия») регулируют порядок доступа и использования
              платформы ТОЛКЪ (далее — «Платформа»). Используя Платформу, вы подтверждаете своё согласие
              с настоящими Условиями. Если вы не согласны с каким-либо положением, пожалуйста, прекратите
              использование Платформы.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">2. Описание сервиса</h2>
            <p className="text-muted-foreground leading-relaxed">
              Платформа ТОЛКЪ предоставляет инструменты для изучения языков с использованием технологий
              искусственного интеллекта, включая создание языковых профилей, генерацию упражнений,
              отслеживание прогресса и взаимодействие между учениками и преподавателями.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">3. Регистрация и аккаунт</h2>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Для использования Платформы необходимо создать учётную запись.</li>
              <li>Вы обязуетесь предоставить достоверную информацию при регистрации.</li>
              <li>Вы несёте ответственность за сохранность данных доступа к своему аккаунту.</li>
              <li>Запрещается передавать аккаунт третьим лицам.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">4. Правила использования</h2>
            <p className="text-muted-foreground leading-relaxed mb-2">При использовании Платформы запрещается:</p>
            <ul className="list-disc pl-6 text-muted-foreground space-y-2">
              <li>Нарушать права других пользователей.</li>
              <li>Загружать вредоносный контент или вирусы.</li>
              <li>Использовать Платформу для незаконной деятельности.</li>
              <li>Попытки несанкционированного доступа к данным других пользователей.</li>
              <li>Автоматизированный сбор данных (скрейпинг) без разрешения.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">5. Интеллектуальная собственность</h2>
            <p className="text-muted-foreground leading-relaxed">
              Все материалы Платформы, включая дизайн, код, тексты и языковые профили, являются
              интеллектуальной собственностью разработчиков. Пользовательский контент (загруженные
              материалы, созданные курсы) остаётся собственностью пользователя.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">6. Ограничение ответственности</h2>
            <p className="text-muted-foreground leading-relaxed">
              Платформа предоставляется «как есть». Мы не гарантируем бесперебойную работу сервиса
              и не несём ответственности за убытки, связанные с использованием или невозможностью
              использования Платформы.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">7. Изменение условий</h2>
            <p className="text-muted-foreground leading-relaxed">
              Мы оставляем за собой право изменять настоящие Условия. О существенных изменениях
              пользователи будут уведомлены через Платформу. Продолжение использования после
              уведомления означает согласие с новыми Условиями.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">8. Прекращение доступа</h2>
            <p className="text-muted-foreground leading-relaxed">
              Мы можем приостановить или прекратить доступ к аккаунту в случае нарушения настоящих
              Условий. Пользователь может удалить свой аккаунт в любое время.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Terms;
