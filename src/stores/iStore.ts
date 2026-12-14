import axios from 'axios';
import { action, IObservableArray, observable } from 'mobx';
import { computedFn } from 'mobx-utils';
import {
    all as apiAll,
    create as apiCreate,
    destroy as apiDestroy,
    find as apiFind,
    update as apiUpdate
} from '../api/api_model';
import ApiModel from '../models/ApiModel';
import { EndPoint } from './EndPoint';
import { RootStore } from './stores';

type ApiModelInst = ApiModel<any, any>;
export class ResettableStore {
    resetUserData() {
        /**
         * Reset the store to its initial state
         */
        throw new Error('Not implemented');
    }
}

export class LoadeableStore<T> {
    loadPublic(semesterId?: string): Promise<T | T[]> {
        /**
         * Load the data from the public api
         */
        throw new Error('Not implemented');
    }
    loadAuthorized(semesterId?: string): Promise<T | T[]> {
        /**
         * Load the data from the authorized api
         */
        throw new Error('Not implemented');
    }
    initialPublicLoadPerformed: boolean = false;
    initialAuthorizedLoadPerformed: boolean = false;
    initialLoadPerformed: boolean = false;
}

export type ApiAction =
    | `loadPublic-${string}`
    | `loadAuthorized-${string}`
    | 'create'
    | `load-${string}`
    | `save-${string}`
    | `destroy-${string}`;
export enum ApiState {
    IDLE = 'idle',
    LOADING = 'loading',
    ERROR = 'error',
    SUCCESS = 'success'
}

const API_STATE_RESET_TIMEOUT = 1500;

abstract class iStore<Model extends { id: string }, Api = ''>
    extends ResettableStore
    implements LoadeableStore<any>
{
    abstract readonly root: RootStore;

    abstract readonly ApiEndpoint: EndPoint;

    abstract models: IObservableArray<ApiModel<Model, Api | ApiAction>>;

    abortControllers = new Map<Api | ApiAction, AbortController>();
    apiState = observable.map<Api | ApiAction, ApiState>();

    withAbortController<T>(sigId: Api | ApiAction, fn: (ct: AbortController) => Promise<T>) {
        const sig = new AbortController();
        if (this.abortControllers.has(sigId)) {
            this.abortControllers.get(sigId)?.abort();
        }
        this.abortControllers.set(sigId, sig);
        this.apiState.set(sigId, ApiState.LOADING);
        return fn(sig)
            .then(
                action((res) => {
                    this.apiState.set(sigId, ApiState.SUCCESS);
                    return res;
                })
            )
            .catch(
                action((err) => {
                    if (axios.isCancel(err)) {
                        return { data: null } as T;
                    } else {
                        this.apiState.set(sigId, ApiState.ERROR);
                    }
                    throw err;
                })
            )
            .finally(() => {
                if (this.abortControllers.get(sigId) === sig) {
                    this.abortControllers.delete(sigId);
                }
                setTimeout(
                    action(() => {
                        if (this && !this.abortControllers.has(sigId)) {
                            this.apiState.delete(sigId);
                        }
                    }),
                    API_STATE_RESET_TIMEOUT
                );
            });
    }

    get initialPublicLoadPerformed() {
        return this.ApiEndpoint.loaded('public');
    }

    get initialAuthorizedLoadPerformed() {
        return this.ApiEndpoint.loaded('authorized');
    }

    get initialLoadPerformed() {
        return this.ApiEndpoint.loaded('all');
    }

    abstract createModel(data: Model, state?: 'load' | 'create'): ApiModel<Model, Api | ApiAction>;

    apiStateFor = computedFn(
        function (this: iStore<Model, Api>, sigId?: Api | ApiAction): ApiState {
            if (!sigId) {
                return ApiState.IDLE;
            }
            return this.apiState.get(sigId) || ApiState.IDLE;
        },
        { keepAlive: true }
    );

    // function <V extends ApiModel<Model, Api | ApiAction>>(this: iStore<Model, Api>, id?: string): V {
    find = computedFn(
        function <T>(this: iStore<Model, Api>, id?: string | null): (T & ApiModel<any>) | undefined {
            if (!id) {
                return;
            }
            return this.models.find((d) => d.id === id) as T & ApiModel<any>;
        },
        { keepAlive: true }
    );

    @action
    addToStore(data: Model, state?: 'load' | 'create'): ApiModel<Model, Api | ApiAction> | undefined {
        /**
         * Adds a new model to the store. Existing models with the same id are replaced.
         */
        if (!data) {
            return;
        }
        const model = this.createModel(data, state);
        const old = this.find<ApiModel<Model, Api | ApiAction>>(model.id);
        if (old && old.updatedAt.getTime() >= model.updatedAt.getTime()) {
            return old;
        }
        if (old) {
            this.models.remove(old);
        }
        this.models.push(model);
        return model;
    }

    @action
    bulkAddToStore(data: Model[], state?: 'load' | 'create'): ApiModel<Model, Api | ApiAction>[] {
        /**
         * Adds a new model to the store. Existing models with the same id are replaced.
         */
        if (data.length < 1) {
            return [];
        }
        if (data.length < 30) {
            return data
                .map((m) => this.addToStore(m, state))
                .filter((m): m is ApiModel<Model, Api | ApiAction> => !!m);
        }
        const newIds = new Set(data.map((m) => m.id).filter(Boolean));
        const newModels = data.map((m) => {
            const model = this.createModel(m, state);
            const old = this.find<ApiModel<Model, Api | ApiAction>>(model.id);
            if (old && old.updatedAt.getTime() >= model.updatedAt.getTime()) {
                return old;
            }
            return model;
        });
        const currentModels = this.models.filter((m) => !newIds.has(m.id));
        // Kept models stay in use: cleaning them up would stop the validation of an event being edited.
        const keptModels = new Set(newModels);
        const removedModels = this.models.filter((m) => newIds.has(m.id) && !keptModels.has(m));
        const all = [...currentModels, ...newModels];
        this.models.replace(all);
        removedModels.forEach((m) => m.cleanup(false));
        return all;
    }

    @action
    removeFromStore(id: string, destroyed?: boolean): ApiModel<Model, Api | ApiAction> | undefined {
        /**
         * Removes the model to the store
         */
        const old = this.find<ApiModel<Model, Api | ApiAction>>(id);
        if (old) {
            this.models.remove(old);
            old.cleanup(destroyed);
        }
        return old;
    }

    @action
    postLoad(
        models: ApiModel<Model, Api | ApiAction>[],
        publicModels: boolean,
        success?: boolean
    ): Promise<any> {
        /**
         * Post load hook
         */
        return Promise.resolve();
    }

    @action
    _load(endPoint: string, models: 'public' | 'authorized', sigId: Api | ApiAction) {
        return this.withAbortController(sigId, (sig) => {
            return apiAll<Model>(endPoint, sig.signal)
                .then(
                    action(({ data }) => {
                        if (data) {
                            this.bulkAddToStore(data);
                        }
                        return this.postLoad(this.models, models === 'public', true)
                            .then(() => {
                                return this.models;
                            })
                            .catch((err) => {
                                console.warn('Post load hook failed', err);
                                return this.models;
                            })
                            .finally(() => {
                                this.ApiEndpoint.setLoaded(models);
                            });
                    })
                )
                .catch((err) => {
                    if (
                        err.code === 'ERR_BAD_REQUEST' &&
                        err.response?.status === 401 &&
                        err.response?.data?.error === 'Unauthorized'
                    ) {
                        return;
                    }
                    if (err.code !== 'ERR_CANCELED') {
                        this.ApiEndpoint.setLoaded(models);
                    }
                    console.warn(endPoint, err.code, err);
                    return this.postLoad([], models === 'public', false)
                        .then(() => [])
                        .catch(() => []);
                });
        });
    }

    @action
    loadPublic(semesterId?: string): Promise<ApiModel<Model, Api | ApiAction>[]> {
        if (!this.ApiEndpoint.hasPublicRoute) {
            return this.postLoad([], true, true)
                .then(() => [])
                .catch(() => []);
        }
        return this._load(
            this.ApiEndpoint.routeWithSemesterId('public', semesterId),
            'public',
            `loadPublic-${this.ApiEndpoint.Base}-${semesterId}`
        ).then((models) => {
            return models ?? [];
        });
    }

    @action
    loadAuthorized(semesterId?: string): Promise<ApiModel<Model, Api | ApiAction>[]> {
        if (!this.ApiEndpoint.hasAuthorizedRoute) {
            return this.postLoad([], false, true)
                .then(() => [])
                .catch(() => []);
        }
        return this._load(
            this.ApiEndpoint.routeWithSemesterId('authorized', semesterId),
            'authorized',
            `loadAuthorized-${semesterId}`
        ).then((models) => {
            return models ?? [];
        });
    }

    @action
    resetUserData() {
        const anonymeModels = this.models.slice().filter((m) => !m.isUserModel);
        this.models.replace(anonymeModels);
        this.ApiEndpoint.reset('authorized');
    }

    @action
    loadModel(id: string) {
        if (!id) {
            return Promise.resolve(undefined);
        }
        return this.withAbortController(`load-${id}`, (sig) => {
            return apiFind<Model>(`${this.ApiEndpoint.Base}/${id}`, sig.signal);
        })
            .then(
                action(({ data }) => {
                    if (data && Object.keys(data).length > 0) {
                        return this.addToStore(data, 'load');
                    } else {
                        /** apparently the model is not present anymore - remove it from the store */
                        return this.removeFromStore(id);
                    }
                })
            )
            .catch((err) => {
                if (axios.isCancel(err)) {
                    return;
                } else {
                    /** apparently the model is not present anymore - remove it from the store */
                    this.removeFromStore(id);
                    return;
                }
            });
    }

    @action
    save(model: ApiModel<Model, Api | ApiAction>): Promise<ApiModel<Model, Api | ApiAction> | undefined> {
        if (model.isDirty) {
            const { id } = model;
            return this.withAbortController(`save-${id}`, (sig) => {
                return apiUpdate<Model>(`${this.ApiEndpoint.Base}/${id}`, model.props, sig.signal);
            }).then(
                action(({ data }) => {
                    if (data) {
                        return this.addToStore(data);
                    }
                    return undefined;
                })
            );
        }
        return Promise.resolve(undefined);
    }

    @action
    destroy(model: ApiModel<Model, Api | ApiAction>) {
        const { id } = model;
        this.withAbortController(`destroy-${id}`, (sig) => {
            return apiDestroy<Model>(`${this.ApiEndpoint.Base}/${id}`, sig.signal);
        }).then(
            action(() => {
                this.removeFromStore(id, true);
            })
        );
    }

    @action
    create(model: Partial<Model>) {
        /**
         * Save the model to the api
         */
        return this.withAbortController('create', (sig) => {
            return apiCreate<Model>(this.ApiEndpoint.Base, model, sig.signal);
        }).then(
            action(({ data }) => {
                return this.addToStore(data, 'create');
            })
        );
    }
}

export default iStore;
