import { Redirect, Route, Router, Switch } from 'wouter';
import Auth from './pages/Auth';
import Home from './pages/Home';
import { RouteScrollReset } from './lib/ui';
import { Team, My, Recharge, Attendance } from './pages/Main';
import { Tasks, HistoryPage, Support, Rules, Bank, Gift, Password, Withdraw, About, Download, Products } from './pages/More';

function App() {
  return (
    <Router base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <RouteScrollReset />
      <div className="shell">
        <Switch>
          <Route path="/login"><Auth mode="login" key="login" /></Route>
          <Route path="/register"><Auth mode="register" key="register" /></Route>
          <Route path="/"><Home /></Route>
          <Route path="/home"><Home /></Route>
          <Route path="/notifications"><Home notif /></Route>
          <Route path="/team" component={Team} />
          <Route path="/my" component={My} />
          <Route path="/recharge" component={Recharge} />
          <Route path="/attendance" component={Attendance} />
          <Route path="/tasks" component={Tasks} />
          <Route path="/history" component={HistoryPage} />
          <Route path="/support" component={Support} />
          <Route path="/rules" component={Rules} />
          <Route path="/bank" component={Bank} />
          <Route path="/gift" component={Gift} />
          <Route path="/products" component={Products} />
          <Route path="/withdraw" component={Withdraw} />
          <Route path="/about" component={About} />
          <Route path="/password" component={Password} />
          <Route path="/download" component={Download} />
          <Route><Redirect to="/home" /></Route>
        </Switch>
      </div>
    </Router>
  );
}
export default App;
