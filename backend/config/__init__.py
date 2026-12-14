import pymysql

# Enable pure-Python PyMySQL as Django's MySQLdb driver
pymysql.version_info = (2, 2, 1, "final", 0)
pymysql.install_as_MySQLdb()
