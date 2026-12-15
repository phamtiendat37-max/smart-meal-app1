"""Create/reset an account login in the private database; no credentials in source."""
import argparse
import getpass
import os
from pathlib import Path

from backend.accounts import Accounts, DEFAULT_DATABASE


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--email', required=True)
    parser.add_argument('--name', required=True)
    args = parser.parse_args()
    password = os.environ.get('BEP_ACCOUNT_PASSWORD')
    if password is None:
        password = getpass.getpass('Password (10-128 characters): ')
        if password != getpass.getpass('Repeat password: '):
            parser.error('Passwords do not match.')
    database = Path(os.environ.get('AUTH_DATABASE_PATH', str(DEFAULT_DATABASE)))
    if not database.is_absolute():
        database = DEFAULT_DATABASE.parents[1] / database
    try:
        Accounts(database).set_credentials(args.email, password, args.name)
    except ValueError as error:
        parser.error(str(error))
    print('Account saved. Previous sessions for this account were revoked.')
