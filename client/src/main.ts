import './styles.css';
import { AppModel } from './model/app-model';
import { AppController } from './controller/app-controller';

const root = document.getElementById('app')!;
void new AppController(root, new AppModel()).start();
