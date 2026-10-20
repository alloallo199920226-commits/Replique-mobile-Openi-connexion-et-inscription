import { Redirect, Route, Router, Switch, useLocation } from 'wouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Auth from './pages/Auth';
import Home from './pages/Home';
import AdminApp from './admin/AdminApp';
import ImportedAdmin from './admin/ImportedAdmin';
import { Loading, RouteScrollReset } from './lib/ui';
import { RequireAuth, useConfig } from './lib/session';
import { Team, My, Recharge, Attendance } from './pages/Main';
import { RechargeHistory, WithdrawHistory, ActiveProducts, TeamDetails } from './pages/Details';
import { HistoryPage, Support, Rules, Gift, Password, About, Download } from './pages/More';
import { Tasks, Bank, Withdraw, Products } from './pages/Money';
import { ChooseOperator, DepositConfirmation } from './pages/Pay';

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } });

const priv = (C: () => React.JSX.Element) => () => <RequireAuth><C /></RequireAuth>;
const PHome = priv(() => <Home />);
const PNotif = priv(() => <Home notif />);
const PRH = priv(RechargeHistory), PWH = priv(WithdrawHistory), PAP = priv(ActiveProducts), PTD = priv(TeamDetails);
const PTeam = priv(Team), PMy = priv(My), PRecharge = priv(Recharge), PAtt = priv(Attendance), PTasks = priv(Tasks), PHist = priv(HistoryPage),
  PBank = priv(Bank), PGift = priv(Gift), PProd = priv(Products), PWd = priv(Withdraw), PPw = priv(Password), PChoose = priv(ChooseOperator), PConfirm = priv(DepositConfirmation);

function Shell() {
  const [loc] = useLocation();
  const cfg = useConfig();
  const adminPath = (cfg.data?.admin_path || '/console').replace(/\/$/, '') || '/console';
  if (loc === adminPath + '/native' || loc.startsWith(adminPath + '/native/')) return <AdminApp />;
  if (loc === adminPath || loc.startsWith(adminPath + '/')) return <ImportedAdmin nativePath={adminPath + '/native'} />;
  const known = ['/', '/login', '/register', '/home', '/notifications', '/team', '/my', '/recharge', '/attendance', '/tasks', '/history', '/support', '/rules', '/bank', '/gift', '/products', '/withdraw', '/about', '/password', '/download', '/recharge/history', '/withdraw/history', '/products/active', '/team/details', '/choisir-operateur', '/confirmation-depot'];
  if (cfg.isLoading && !known.includes(loc)) return <div className="shell"><Loading /></div>;
  return (
    <div className="shell">
      <Switch>
        <Route path="/login"><Auth mode="login" key="login" /></Route>
        <Route path="/register"><Auth mode="register" key="register" /></Route>
        <Route path="/" component={PHome} />
        <Route path="/home" component={PHome} />
        <Route path="/notifications" component={PNotif} />
        <Route path="/team/details" component={PTD} />
        <Route path="/recharge/history" component={PRH} />
        <Route path="/withdraw/history" component={PWH} />
        <Route path="/products/active" component={PAP} />
        <Route path="/team" component={PTeam} />
        <Route path="/my" component={PMy} />
        <Route path="/recharge" component={PRecharge} />
        <Route path="/attendance" component={PAtt} />
        <Route path="/tasks" component={PTasks} />
        <Route path="/history" component={PHist} />
        <Route path="/support" component={Support} />
        <Route path="/rules" component={Rules} />
        <Route path="/bank" component={PBank} />
        <Route path="/gift" component={PGift} />
        <Route path="/products" component={PProd} />
        <Route path="/choisir-operateur" component={PChoose} />
        <Route path="/confirmation-depot" component={PConfirm} />
        <Route path="/withdraw" component={PWd} />
        <Route path="/about" component={About} />
        <Route path="/password" component={PPw} />
        <Route path="/download" component={Download} />
        <Route><Redirect to="/home" /></Route>
      </Switch>
    </div>
  );
}
function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <RouteScrollReset />
        <Shell />
      </Router>
    </QueryClientProvider>
  );
}
export default App;
